import { randomBytes } from "node:crypto";
import { expect, type Page, test as base } from "@playwright/test";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";
import ar from "../../messages/ar.json" with { type: "json" };
import en from "../../messages/en.json" with { type: "json" };
import brand from "../../brand/brand.json" with { type: "json" };

process.loadEnvFile(".env.local");
if (!process.env.NEXT_PUBLIC_SUPABASE_URL!.includes("127.0.0.1")) throw new Error("These tests only run on a local database.");
export const service = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, { auth: { persistSession: false } });
const ok = <T>({ data, error }: { data: T; error: unknown }) => { if (error) throw error; return data as NonNullable<T>; };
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
    const mine = data.users.filter((x) => made.includes(x.email ?? "")), ids = mine.map((u) => u.id);
    // Conversations keep people and suppliers from being deleted, so they go first.
    const { data: shops } = await service.from("supplier_members").select("supplier_id").in("user_id", ids);
    await service.from("conversations").delete().in("buyer_id", ids);
    await service.from("conversations").delete().in("supplier_id", (shops ?? []).map((s) => s.supplier_id));
    const { data: requests } = await service.from("sourcing_requests").select("id").in("buyer_id", ids);
    for (const [bucket, folders] of [["message-files", ids], ["request-files", (requests ?? []).map((r) => r.id)]] as const) for (const folder of folders) {
      const { data: files } = await service.storage.from(bucket).list(folder);
      if (files?.length) await service.storage.from(bucket).remove(files.map((f) => `${folder}/${f.name}`));
    }
    for (const u of mine) {
      const { data: m } = await service.from("supplier_members").select("supplier_id").eq("user_id", u.id);
      for (const row of m ?? []) {
        for (const bucket of ["supplier-photos", "supplier-documents", "product-photos"]) {
          const { data: files } = await service.storage.from(bucket).list(row.supplier_id);
          if (files?.length) await service.storage.from(bucket).remove(files.map((f) => `${row.supplier_id}/${f.name}`));
        }
        await service.from("suppliers").delete().eq("id", row.supplier_id);
      }
      await service.from("interview_slots").delete().eq("created_by", u.id);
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
export const userId = async (email: string) => (await service.auth.admin.listUsers({ perPage: 1000 })).data.users.find((u) => u.email === email)!.id;
/** A conversation with one message from each side, written straight to the database. */
export async function talk(buyer: string, seller: string, supplier: string, product?: string) {
  const conversation = ok(await service.from("conversations").insert({ buyer_id: await userId(buyer), supplier_id: supplier }).select("id").single()).id as string;
  ok(await service.from("messages").insert({ conversation_id: conversation, sender_side: "buyer", sender_id: await userId(buyer), body: "Can you make 500 pieces by March?", product_id: product ?? null }).select());
  ok(await service.from("messages").insert({ conversation_id: conversation, sender_side: "supplier", sender_id: await userId(seller), body: "نعم، أرسل لنا التصميم." }).select());
  return conversation;
}
/** Reads the newest email from the local test inbox. */
export async function mail(to: string, wait = 5_000) {
  let found: { ID: string; Subject: string } | undefined;
  await expect.poll(async () => {
    const r = await (await fetch(`http://127.0.0.1:54324/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`)).json();
    return (found = r.messages[0]);
  }, { timeout: wait }).toBeTruthy();
  const full = await (await fetch(`http://127.0.0.1:54324/api/v1/message/${found!.ID}`)).json();
  // The emailed link points at SITE_URL; the test server has its own port.
  const link = new URL(full.HTML.match(/href="([^"]+)"/)[1].replaceAll("&amp;", "&"));
  return { subject: found!.Subject, html: full.HTML as string, path: link.pathname + link.search };
}

export const picture = (background = "#767d92") => sharp({ create: { width: 640, height: 480, channels: 3, background } }).jpeg().toBuffer();
/** A complete application for someone who has an account, at the stage asked for. Written straight to the database. */
export async function company(email: string, status: string, over: object = {}) {
  const { data: { users } } = await service.auth.admin.listUsers({ perPage: 1000 });
  const user = users.find((u) => u.email === email)!.id;
  const city = ok(await service.from("cities").select("id").eq("slug", "cairo").single()).id, category = ok(await service.from("categories").select("id").eq("slug", "caps").single()).id;
  const supplier = ok(await service.from("suppliers").insert({ track: "own_factory", country_code: "EG", city_id: city }).select("id").single()).id as string;
  ok(await service.from("supplier_members").insert({ supplier_id: supplier, user_id: user, role: "owner" }).select());
  ok(await service.from("supplier_texts").insert([{ supplier_id: supplier, locale: "en", display_name: "Nile Cap Factory" }, { supplier_id: supplier, locale: "ar", display_name: "مصنع النيل للكابات" }]).select());
  ok(await service.from("supplier_private").insert({ supplier_id: supplier, legal_name: "Nile Caps LLC", factory_address: "12 Industry Road, Cairo", contact_name: "Omar Said", contact_email: "omar@nile.test", contact_phone: "+20 100 000 0000" }).select());
  const at = (stages: string[]) => (stages.includes(status) ? "2026-12-20" : null);
  ok(await service.from("supplier_state").insert({ supplier_id: supplier, approved_at: at(["approved"]) }).select());
  ok(await service.from("supplier_verifications").insert({ supplier_id: supplier, interview_passed_on: at(["quality_check", "approved"]), quality_passed_on: at(["approved"]), last_checked_on: at(["approved"]) }).select());
  ok(await service.from("supplier_categories").insert({ supplier_id: supplier, category_id: category }).select());
  const application = ok(await service.from("applications").insert({ supplier_id: supplier, status, submitted_at: status === "draft" ? null : "2026-12-18T10:00:00Z", decided_at: at(["approved"]),
    moq_min: 100, moq_max: 1200, lead_time_min_days: 14, lead_time_max_days: 30, machines: "8 embroidery machines\n12 sewing machines", monthly_capacity: 9000, ...over }).select("id").single()).id as string;
  for (const [table, bucket, kind] of [["supplier_photos", "supplier-photos", "sample"], ["supplier_photos", "supplier-photos", "factory"], ["supplier_documents", "supplier-documents", "tax_card"]] as const) {
    const storage_path = `${supplier}/${kind}.webp`;
    ok(await service.storage.from(bucket).upload(storage_path, await sharp(await picture()).webp().toBuffer(), { contentType: "image/webp" }));
    ok(await service.from(table).insert({ supplier_id: supplier, kind, storage_path, ...(table === "supplier_documents" ? { status: "current" } : {}) }).select());
  }
  return { supplier, application };
}
/** An approved company with a running plan and one product buyers can see. Names carry a word no other test uses. */
export async function shop(email: string, over: object = {}) {
  const word = `Zq${randomBytes(4).toString("hex").replace(/\d/g, (d) => "ghijklmnop"[Number(d)]!)}`, { supplier } = await company(email, "approved");
  ok(await service.from("supplier_subscriptions").insert({ supplier_id: supplier, status: "active", current_period_end: new Date(Date.now() + 9e8).toISOString() }).select());
  const category = ok(await service.from("categories").select("id").eq("slug", "caps").single()).id;
  const product = ok(await service.from("products").insert({ supplier_id: supplier, category_id: category, moq: 1200, moq_unit: "piece", price_min: 4.2, price_max: 5.1, currency_code: "USD", lead_time_min_days: 14, lead_time_max_days: 21, delivery_min_days: 3, delivery_max_days: 5, sample_available: true, status: "draft" }).select("id").single()).id as string;
  ok(await service.from("product_texts").insert([{ product_id: product, locale: "en", name: `${word} cap`, description: "Cotton twill with a curved peak." }, { product_id: product, locale: "ar", name: `كاب ${word}`, description: "قطن تويل بحافة منحنية." }]).select());
  ok(await service.from("products").update({ status: "live", review: "approved", published_at: new Date().toISOString(), ...over }).eq("id", product).select());
  return { supplier, product, word };
}
/** Makes sure there is a price and a way to pay. Marked as an example, so demo:remove clears it. */
export async function offer() {
  await service.from("plan_settings").update({ price: 500, currency_code: "EGP", is_example: true, instructions: { en: "Bank: Test Bank\nAccount: 0000-TEST", ar: "البنك: بنك تجريبي\nالحساب: 0000-TEST" } }).is("price", null);
  return ok(await service.from("plan_settings").select("*").single());
}
export async function openSlot(admin: string, minutesFromNow: number) {
  const { data: { users } } = await service.auth.admin.listUsers({ perPage: 1000 });
  return ok(await service.from("interview_slots").insert({ created_by: users.find((u) => u.email === admin)!.id, starts_at: new Date(Date.now() + minutesFromNow * 60_000).toISOString(), minutes: 30, method: "video", place: "https://meet.test/abc" }).select("id").single()).id as string;
}
