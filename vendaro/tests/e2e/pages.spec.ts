import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { company, expect, locales, offer, openSlot, service, shop, signIn, talk, test, texts, userId } from "./helpers";

const sizes = { mobile: { width: 375, height: 812 }, tablet: { width: 768, height: 1024 }, desktop: { width: 1280, height: 900 } };
const publicPages = ["", "/sign-in", "/sign-up", "/forgot-password", "/reset-password", "/check-email", "/auth/confirm", "/supplier/sign-in", "/supplier/sign-up", "/admin/sign-in", "/terms", "/privacy", "/requests/new", "/no-such-page"];
const shots = process.env.SHOTS;

/** path null: the page as it is now. */
const refused = new WeakMap<Page, string[]>();
test.beforeEach(({ page }) => {
  const list: string[] = [];
  refused.set(page, list);
  page.on("console", (m) => { if (/Content Security Policy|hydrat/i.test(m.text())) list.push(m.text()); });
});
async function inspect(page: Page, path: string | null, l: string, size: keyof typeof sizes, name = path || "/home") {
  if (path !== null) await page.goto(`/${l}${path}`);
  const where = `${l} ${name} ${size}`;
  await expect(page.locator("html")).toHaveAttribute("dir", l === "ar" ? "rtl" : "ltr");
  // Visible, not just present: while a page streams in, its content waits hidden behind the loading screen.
  await expect(page.locator("h1"), where).toBeVisible();
  await expect(page.locator(".skeleton"), where).toHaveCount(0);
  await expect(page.getByRole("main"), `${where}: a text with an unfilled {place}`).not.toContainText(/\{[a-zA-Z]+\}/);
  await expect(page.locator("h1"), where).toHaveCount(1);
  expect(await page.locator(`${(await page.locator("dialog[open]").count()) ? "dialog[open] " : ""}.btn--primary:visible`).count(), `${where}: blue buttons`).toBeLessThanOrEqual(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${where}: sideways scroll`).toBeLessThanOrEqual(0);
  await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished))); // colours are measured once a dialog has faded in
  // The tab bar covers whatever is scrolled under it, which is not that link being too small. It is measured in its place at the end.
  const flat = await page.addStyleTag({ content: ".tabbar { position: static !important }" });
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`), where).toEqual([]);
  await flat.evaluate((el) => (el as Element).remove());
  expect(await page.evaluate(() => [...document.querySelectorAll("dialog[open], dialog[open] .dialog-body")].filter((d) => d.scrollWidth > d.clientWidth + 1).length), `${where}: text cut off in the dialog`).toBe(0);
  expect(refused.get(page), `${where}: blocked by the browser`).toEqual([]);
  if (shots) await page.screenshot({ path: `${shots}/${l}_${name.replace(/[^a-z-]+/g, "_")}-${size}.png`, fullPage: path !== null });
}

for (const l of locales) for (const size of Object.keys(sizes) as (keyof typeof sizes)[]) {
  test.describe(`${l} ${size}`, () => {
    test.use({ viewport: sizes[size] });
    test("public pages", async ({ page }) => { for (const p of publicPages) await inspect(page, p, l, size); });
    test("signed-in pages", async ({ page, account }) => {
      const email = await account({ admin: true });
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["", "/account", "/supplier/start"]) await inspect(page, p, l, size);
      await page.goto(`/${l}/supplier/start`);
      await page.getByLabel(texts[l].supplier.company).fill(l === "ar" ? "مصنع النيل للكابات" : "Nile Cap Factory");
      await page.getByRole("button", { name: texts[l].supplier.startButton }).click();
      await expect(page.getByRole("heading", { level: 1 })).toContainText(/Nile|النيل/);
      for (const p of ["/supplier", "/supplier/application", "/supplier/application/company", "/supplier/application/production", "/supplier/application/files", "/supplier/verification"]) await inspect(page, p, l, size);
    });
    test("supplier pages at every stage", async ({ page, account }) => {
      const [email, admin] = [await account(), await account({ admin: true })];
      const { application, supplier } = await company(email, "applied");
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      const show = async (name: string, path = "/supplier") => inspect(page, path, l, size, name);
      await show("applied");
      await show("locked", "/supplier/application");
      await service.from("information_requests").insert({ application_id: application, message: "Please send a clearer tax card." });
      await show("asked");
      await show("answering", "/supplier/application");
      await service.from("information_requests").delete().eq("application_id", application);
      await service.from("applications").update({ status: "interview" }).eq("id", application);
      const slot = await openSlot(admin, 60 * 24 * 40);
      await show("choose-time");
      await show("slots", "/supplier/interview");
      await service.from("interview_bookings").insert({ slot_id: slot, application_id: application });
      await show("booked");
      await service.from("applications").update({ status: "rejected", rejected_from: "interview", rejection_reason: "The samples did not match the photos.", reapply_on: "2026-12-01" }).eq("id", application);
      await show("rejected");
      await service.from("applications").update({ status: "approved", decided_at: "2026-12-22" }).eq("id", application);
      await service.from("supplier_verifications").update({ interview_passed_on: "2026-12-20", quality_passed_on: "2026-12-21", last_checked_on: "2026-12-21" }).eq("supplier_id", supplier);
      await service.from("supplier_state").update({ approved_at: "2026-12-22" }).eq("supplier_id", supplier);
      await show("approved");
      await show("change", "/supplier/verification");
    });
    test("catalog pages", async ({ page, account }) => {
      const email = await account(), { supplier, product, word } = await shop(email);
      for (const p of ["/search", "/categories", "/suppliers", "/search?q=nothingatallmatches", "/search?moqTo=1&lead=7"]) await inspect(page, p, l, size);
      await inspect(page, `/search?q=${word}`, l, size, "found");
      if (size !== "desktop") {
        await page.getByRole("button", { name: texts[l].filters.title }).click();
        await inspect(page, null, l, size, "filters-dialog");
      }
      await inspect(page, `/products/${product}`, l, size, "product");
      await page.getByRole("button", { name: texts[l].badge.open }).click();
      await inspect(page, null, l, size, "badge-dialog");
      await inspect(page, `/suppliers/${supplier}`, l, size, "supplier");
      await inspect(page, `/suppliers/${supplier}?view=about`, l, size, "supplier-about");
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      await inspect(page, "/saved", l, size, "saved-empty");
      await page.goto(`/${l}/products/${product}`);
      await page.getByRole("button", { name: texts[l].catalog.saveProduct }).click();
      await expect(page.getByRole("button", { name: texts[l].catalog.savedButton })).toBeVisible();
      await inspect(page, "/saved?view=products", l, size, "saved");
      await inspect(page, "", l, size, "home-again");
    });
    test("message pages", async ({ page, account }) => {
      const [seller, buyer] = [await account(), await account()], { supplier, product, word } = await shop(seller), me = await userId(buyer), m = texts[l].messages;
      await page.goto(`/${l}/products/${product}`);
      await page.getByRole("button", { name: m.messageSupplier }).click();
      await inspect(page, null, l, size, "message-dialog");
      await page.getByLabel(m.yourMessage).fill("500 pieces, cotton twill, by March");
      await page.getByRole("button", { name: m.signInSend }).click();
      await expect(page).toHaveURL(/sign-in/);
      await inspect(page, null, l, size, "sign-in-with-message");
      await page.context().clearCookies();
      await signIn(page, buyer, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["/messages", "/notifications", "/requests", "/requests/new"]) await inspect(page, p, l, size, `${p}-empty`);
      await inspect(page, `/messages/new?supplier=${supplier}&product=${product}&problem=tooFast`, l, size, "message-new");
      await inspect(page, `/messages/new?supplier=${me}`, l, size, "message-gone");
      const conversation = await talk(buyer, seller, supplier, product);
      const { data: r } = await service.from("sourcing_requests").insert({ buyer_id: me, product: `${word} aprons`, quantity: 200, unit: "piece", budget: 4000, currency_code: "EGP", details: "Two pockets." }).select("id").single();
      await inspect(page, "/messages", l, size, "messages");
      await inspect(page, "/notifications", l, size, "notifications");
      await inspect(page, "", l, size, "home-replies");
      await inspect(page, `/messages/${conversation}?product=${product}`, l, size, "thread");
      await page.getByRole("button", { name: m.more }).click();
      await page.getByRole("menuitem", { name: m.report }).click();
      await inspect(page, null, l, size, "report-dialog");
      await service.from("conversation_blocks").insert({ conversation_id: conversation, side: "supplier", blocked_by: await userId(seller) });
      await inspect(page, `/messages/${conversation}`, l, size, "thread-blocked");
      await inspect(page, "/requests", l, size, "requests");
      await inspect(page, `/requests/${r!.id}`, l, size, "request");
      await inspect(page, `/products/${product}`, l, size, "product-again");
    });
    test("account deletion pages", async ({ page, account }) => {
      const [admin, seller] = [await account({ admin: true }), await account()], { supplier } = await shop(seller), id = await userId(seller);
      await talk(admin, seller, supplier);
      await service.from("profiles").update({ display_name: `Omar ${id.slice(0, 6)}` }).eq("id", id);
      await service.from("account_deletion_requests").insert({ user_id: id, reason: "We closed the factory." });
      await signIn(page, admin, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      await inspect(page, "/admin/accounts", l, size, "admin-deletion");
      await page.getByRole("row", { name: new RegExp(id.slice(0, 6)) }).getByRole("button", { name: texts[l].admin.deleteAccount }).click();
      await inspect(page, null, l, size, "admin-deletion-dialog");
    });
    test("message pages of suppliers and admins", async ({ page, account }) => {
      const [seller, buyer] = [await account({ admin: true }), await account()], { supplier, product, word } = await shop(seller), me = await userId(buyer);
      await signIn(page, seller, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["/supplier/messages", "/supplier/requests"]) await inspect(page, p, l, size, `${p}-empty`);
      const conversation = await talk(buyer, seller, supplier, product);
      await service.from("messages").insert({ conversation_id: conversation, sender_side: "buyer", sender_id: me, body: "شكرًا. هل السعر يشمل التطريز؟" });
      const { data: r } = await service.from("sourcing_requests").insert({ buyer_id: me, product: `${word} aprons`, quantity: 200, unit: "piece" }).select("id").single();
      await inspect(page, `/admin/requests/${r!.id}`, l, size, "admin-request");
      await service.from("sourcing_request_matches").insert({ request_id: r!.id, supplier_id: supplier, matched_by: await userId(seller) });
      const { data: report } = await service.from("conversation_reports").insert({ conversation_id: conversation, reporter_id: me, side: "buyer", reason: "fraud", details: "They asked for money first." }).select("id").single();
      await inspect(page, "/supplier", l, size, "supplier-waiting");
      for (const p of ["/supplier/messages", "/supplier/requests", "/admin", "/admin/requests", "/admin/reports"]) await inspect(page, p, l, size);
      await inspect(page, `/supplier/messages/${conversation}`, l, size, "supplier-thread");
      await inspect(page, `/supplier/requests/${r!.id}`, l, size, "supplier-request");
      await inspect(page, `/admin/reports/${report!.id}`, l, size, "admin-report");
      await page.getByRole("button", { name: texts[l].messages.readButton }).click();
      await expect(page.getByText("Can you make 500 pieces by March?")).toBeVisible();
      await inspect(page, null, l, size, "admin-report-read");
    });
    test("subscription pages", async ({ page, account }) => {
      test.setTimeout(60_000);
      await offer();
      const email = await account({ admin: true }), { supplier } = await company(email, "approved"), p = texts[l].plan, a = texts[l].admin, day = (n: number) => new Date(Date.now() + n * 864e5).toISOString();
      const plan = (row: object) => service.from("supplier_subscriptions").upsert({ supplier_id: supplier, grace_ends_at: null, provider: null, provider_ref: null, price: null, currency_code: null, ...row });
      const online = { provider: "test", provider_ref: `test_${supplier}`, price: 500, currency_code: "EGP" };
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      await inspect(page, "/supplier/plan", l, size, "plan-none");
      await inspect(page, `/admin/suppliers/${supplier}`, l, size, "admin-plan-none");
      await plan({ status: "trial", current_period_end: day(20) });
      await inspect(page, "/supplier/plan", l, size, "plan-trial");
      await inspect(page, "/supplier", l, size, "overview-trial");
      await service.from("subscription_payments").insert([{ supplier_id: supplier, amount: 500, currency_code: "EGP", status: "refused", reference: "TR-1", note: "No transfer arrived.", decided_at: day(-1) }, { supplier_id: supplier, amount: 500, currency_code: "EGP", status: "claimed", reference: "TR-2" }]);
      await inspect(page, "/supplier/plan", l, size, "plan-claimed");
      for (const path of ["/admin", "/admin/subscriptions", "/admin/subscriptions?status=payment_failed", "/admin/subscriptions/settings"]) await inspect(page, path, l, size);
      await inspect(page, `/admin/suppliers/${supplier}`, l, size, "admin-plan-claimed");
      await page.getByRole("button", { name: a.planChange }).click();
      await inspect(page, null, l, size, "admin-plan-dates");
      await service.from("subscription_payments").delete().eq("supplier_id", supplier).eq("status", "claimed");
      await page.goto(`/${l}/admin/suppliers/${supplier}`);
      await page.getByRole("button", { name: a.recordPayment }).click();
      await inspect(page, null, l, size, "admin-plan-record");
      await plan({ status: "active", current_period_end: day(20), ...online });
      await inspect(page, "/supplier/plan", l, size, "plan-online");
      await page.getByRole("button", { name: p.cancel }).click();
      await inspect(page, null, l, size, "plan-cancel");
      await inspect(page, `/test-payment`, l, size, "test-payment");
      await plan({ status: "payment_failed", current_period_end: day(-1), grace_ends_at: day(6), ...online });
      await inspect(page, "/supplier/plan", l, size, "plan-failed");
      await inspect(page, "/supplier", l, size, "overview-failed");
      await plan({ status: "cancelled", current_period_end: day(9), ...online });
      await inspect(page, "/supplier/plan", l, size, "plan-cancelled");
      await plan({ status: "expired", current_period_end: day(-2) });
      await inspect(page, "/supplier/plan", l, size, "plan-expired");
      await service.from("supplier_state").update({ approved_at: null }).eq("supplier_id", supplier);
      await inspect(page, "/supplier/plan", l, size, "plan-early");
    });
    test("product screens", async ({ page, account }) => {
      const email = await account({ admin: true }), { supplier, product } = await shop(email);
      await signIn(page, email, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["/supplier/products", "/supplier/products/new", "/supplier/profile", "/admin/products", "/admin/categories", "/admin/categories/new"]) await inspect(page, p, l, size);
      await inspect(page, `/supplier/products/${product}`, l, size, "own-product");
      await inspect(page, `/admin/suppliers/${supplier}`, l, size, "admin-plan");
      await service.from("products").update({ status: "draft", review: "waiting", submitted_at: "2026-12-20" }).eq("id", product);
      await inspect(page, `/admin/products/${product}`, l, size, "admin-product");
    });
    test("admin pages", async ({ page, account }) => {
      const [email, admin] = [await account(), await account({ admin: true })];
      const { application, supplier } = await company(email, "applied");
      await openSlot(admin, 60 * 24 * 41);
      await signIn(page, admin, `/${l}/sign-in`, l);
      await expect(page).toHaveURL(`/${l}`);
      for (const p of ["", "/applications", "/applications?stage=applied", "/interviews", "/suppliers", "/changes", "/accounts", "/log"]) await inspect(page, `/admin${p}`, l, size);
      await inspect(page, `/admin/applications/${application}`, l, size, "admin-applied");
      await service.from("applications").update({ status: "interview" }).eq("id", application);
      await inspect(page, `/admin/applications/${application}`, l, size, "admin-interview");
      await page.getByRole("button", { name: texts[l].admin.reject }).click();
      await inspect(page, null, l, size, "reject-dialog");
      await service.from("applications").update({ status: "approved", decided_at: "2026-12-22" }).eq("id", application);
      await service.from("supplier_state").update({ approved_at: "2026-12-22" }).eq("supplier_id", supplier);
      const { data } = await service.from("supplier_change_requests").insert({ supplier_id: supplier, legal_name: "Nile Caps and Hats LLC", factory_address: "40 New Road, Giza" }).select("id").single();
      await inspect(page, `/admin/suppliers/${supplier}`, l, size, "admin-supplier");
      await inspect(page, `/admin/changes/${data!.id}`, l, size, "admin-change");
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
