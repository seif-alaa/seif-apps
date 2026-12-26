import { randomBytes } from "node:crypto";
import { expect, type Page, test as base } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import ar from "../../messages/ar.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import brand from "../../brand/brand.json" with { type: "json" };

process.loadEnvFile(".env.local");
if (!process.env.NEXT_PUBLIC_SUPABASE_URL!.includes("127.0.0.1")) throw new Error("These tests only run on a local database.");
export const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
export const locales = ["en", "ar"] as const;
export type L = (typeof locales)[number];
export const texts = Object.fromEntries((["en", "ar"] as const).map((l) => [l, JSON.parse(JSON.stringify(l === "ar" ? ar : en).replaceAll("[brand]", l === "ar" ? brand.nameAr : brand.name))])) as Record<L, typeof en>;
export const password = "correct horse 9";

// Each test is its own visitor for the rate limits, and cleans up its accounts.
export const test = base.extend<{ account: (over?: { admin?: boolean; terms?: boolean }) => Promise<string>; address: () => string }>({
  extraHTTPHeaders: async ({}, use) => use({ "x-forwarded-for": `10.${[...randomBytes(3)].join(".")}` }),
  address: async ({}, use) => {
    const made: string[] = [];
    await use(() => { made.push(`t-${randomBytes(6).toString("hex")}@e2e.test`); return made.at(-1)!; });
    if (!made.length) return;
    const { data } = await service.auth.admin.listUsers({ perPage: 1000 });
    for (const u of data.users.filter((x) => made.includes(x.email ?? ""))) {
      const { data: m } = await service.from("supplier_members").select("supplier_id").eq("user_id", u.id);
      for (const row of m ?? []) await service.from("suppliers").delete().eq("id", row.supplier_id);
      await service.auth.admin.deleteUser(u.id);
    }
  },
  account: async ({ address }, use) => use(async ({ admin = false, terms = true } = {}) => {
    const email = address();
    const { data, error } = await service.auth.admin.createUser({ email, password, email_confirm: true, user_metadata: { display_name: "Test Person", locale: "en", accepted_terms: terms } });
    if (error) throw error;
    if (admin) await service.from("admins").insert({ user_id: data.user.id });
    return email;
  }),
});
export { expect };

export async function signIn(page: Page, email: string, path = "/en/sign-in", l: L = "en") {
  await page.goto(path);
  await page.getByLabel(texts[l].auth.email).fill(email);
  await page.getByLabel(texts[l].auth.password, { exact: true }).fill(password);
  await page.getByRole("button", { name: texts[l].auth.signIn }).click();
}
/** Reads the newest email from the local test inbox. */
export async function mail(to: string) {
  let found: { ID: string; Subject: string } | undefined;
  await expect.poll(async () => {
    const r = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    return (found = r.messages[0]);
  }).toBeTruthy();
  const full = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${found!.ID}`)).json();
  // The emailed link points at SITE_URL; the test server has its own port.
  const link = new URL(full.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&"));
  return { subject: found!.Subject, html: full.HTML as string, path: link.pathname + link.search };
}
