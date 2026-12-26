import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, locales, signIn, test, texts } from "./helpers";

const sizes = { mobile: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 900 } };
const publicPages = ["", "/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/check-email", "/auth/confirm", "/supplier/sign-in", "/supplier/sign-up", "/admin/sign-in", "/terms", "/privacy", "/no-such-page"];
const shots = process.env.SHOTS;

async function inspect(page: Page, path: string, l: string, size: keyof typeof sizes) {
  await page.goto(`/${l}${path}`);
  const where = `${l}${path || "/home"} ${size}`;
  await expect(page.locator("html")).toHaveAttribute("dir", l === "ar" ? "rtl" : "ltr");
  // Visible, not just present: while a page streams in, its content waits hidden behind the loading screen.
  await expect(page.locator("h1"), where).toBeVisible();
  await expect(page.locator(".skeleton"), where).toHaveCount(0);
  await expect(page.locator("h1"), where).toHaveCount(1);
  expect(await page.locator(".btn--primary").count(), `${where}: blue buttons`).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: sideways scroll`).toBeLessThanOrEqual(0);
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), where).toEqual([]);
  if (shots) await page.screenshot({ path: `${shots}/${l}${(path || "/home").replaceAll("/", "_")}-${size}.png`, fullPage: true });
}

for (const l of locales) for (const size of Object.keys(sizes) as (keyof typeof sizes)[]) {
  test.describe(`${l} ${size}`, () => {
    test.use({ viewport: sizes[size] });
    test("public pages", async ({ page }) => { for (const p of publicPages) await inspect(page, p, l, size); });
    test("signed-in pages", async ({ page, account }) => {
      const email = await account({ admin: true });
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["", "/account", "/supplier/start", "/admin"]) await inspect(page, p, l, size);
      await page.goto(`/${l}/supplier/start`);
      await page.getByLabel(texts[l].supplier.company).fill(l === "ar" ? "مصنع النيل للكابات" : "Nile Cap Factory");
      await page.getByRole("button", { name: texts[l].supplier.startButton }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/Nile|النيل/);
      await inspect(page, "/supplier", l, size);
    });
  });
}

test("the language link keeps the page and the address", async ({ page }) => {
  await page.goto("/en/sign-in?next=%2Faccount");
  await page.getByRole("banner").getByRole("link", { name: "العربية" }).click();
  await expect(page).toHaveURL("/ar/sign-in?next=%2Faccount");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(texts.ar.auth.signInTitle);
});

test("the mobile menu works by keyboard", async ({ page }) => {
  await page.setViewportSize(sizes.mobile);
  await page.goto("/ar");
  const open = page.getByRole("button", { name: texts.ar.common.menu });
  await open.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(open).toBeFocused();
});

test("search engines get both languages and no private pages", async ({ page, request }) => {
  await page.goto("/ar");
  await expect(page.locator('link[hreflang="en"]')).toHaveAttribute("href", /\/en$/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/ar$/);
  await page.goto("/en/terms");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  // A loading screen above public pages would turn these into 200.
  expect((await request.get("/en/no-such-page")).status()).toBe(404);
  expect((await request.get("/en")).status()).toBe(200);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/ar");
});

test("a form works before scripts load", async ({ browser, account }) => {
  const email = await account();
  const page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await signIn(page, email);
  await expect(page).toHaveURL("/en");
});
