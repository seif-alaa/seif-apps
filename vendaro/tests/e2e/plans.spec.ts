import type { Page } from "@playwright/test";
import { company, expect, locales, mail, offer, service, shop, signIn, test, texts } from "./helpers";

test.describe.configure({ mode: "serial" }); // the offer is one for the whole site
let before: Awaited<ReturnType<typeof offer>>;
test.beforeAll(async () => { before = await offer(); });
test.afterAll(async () => { await service.from("plan_settings").update(before).eq("id", true); });
const visible = async (page: Page, supplier: string) => (await page.request.get(`/en/suppliers/${supplier}`)).status();

for (const l of locales) test(`an admin sets the offer and approval starts the free period, ${l}`, async ({ page, account }) => {
  const [admin, seller] = [await account({ admin: true }), await account()], t = texts[l].admin, p = texts[l].plan;
  await signIn(page, admin, `/${l}/sign-in?next=/admin/subscriptions/settings`, l);
  await page.getByLabel(t.freeDays).fill("many");
  await page.getByLabel(t.payEn).fill("Bank: Nile\nAccount: 12");
  await page.getByRole("button", { name: texts[l].common.save }).click();
  await expect(page.getByText(texts[l].validation.freeDays)).toBeVisible();
  await expect(page.getByLabel(t.payEn)).toHaveValue("Bank: Nile\nAccount: 12");
  await page.getByLabel(t.freeDays).fill("٤٥");
  await page.getByLabel(t.priceMonth).fill("500");
  await page.getByRole("button", { name: texts[l].common.save }).click();
  await expect(page.getByText(t.settingsSaved)).toBeVisible();
  await page.goto(`/${l}/admin/log`);
  await expect(page.getByText(texts[l].actions.plan_settings_saved).first()).toBeVisible();
  const { supplier } = await company(seller, "quality_check");
  await service.from("supplier_verifications").update({ quality_passed_on: "2026-12-20" }).eq("supplier_id", supplier);
  expect(await visible(page, supplier)).toBe(404);
  await service.from("supplier_state").update({ approved_at: new Date().toISOString() }).eq("supplier_id", supplier);
  await page.goto(`/${l}/admin/suppliers/${supplier}`);
  await expect(page.getByText(p.trial, { exact: true }).first()).toBeVisible();
  expect(await visible(page, supplier)).toBe(200);
});

test("suppliers and visitors never reach the settings", async ({ page, account }) => {
  const seller = await account();
  await shop(seller);
  for (const path of ["/admin/subscriptions", "/admin/subscriptions/settings"]) { await page.goto(`/en${path}`); await expect(page).toHaveURL(/admin\/sign-in/); }
  await signIn(page, seller);
  await expect(page).toHaveURL("/en");
  for (const path of ["/admin/subscriptions", "/admin/subscriptions/settings"]) { await page.goto(`/en${path}`); await expect(page.getByText(texts.en.errors.notFoundTitle)).toBeVisible(); }
});

test("a payment outside the site: reported, refused, reported again, confirmed", async ({ browser, account }) => {
  test.setTimeout(60_000);
  const [seller, admin] = [await account(), await account({ admin: true })], { supplier } = await shop(seller), t = texts.en, open = async () => (await browser.newContext()).newPage();
  await service.from("supplier_subscriptions").update({ status: "expired", current_period_end: "2026-12-20" }).eq("supplier_id", supplier);
  const [s, a] = [await open(), await open()];
  expect(await visible(s, supplier)).toBe(404);
  await signIn(s, seller, "/en/sign-in?next=/supplier/plan");
  await expect(s.getByText("EGP 500").first()).toBeVisible();
  await s.getByLabel(t.plan.reference).fill("4242 4242 4242 4242");
  await s.getByRole("button", { name: t.plan.claim }).click();
  await expect(s.getByText(t.errors.cardNumber)).toBeVisible();
  await expect(s.getByLabel(t.plan.reference)).toHaveValue("4242 4242 4242 4242");
  await s.getByLabel(t.plan.reference).fill("TR-778");
  await s.getByRole("button", { name: t.plan.claim }).click();
  await expect(s.getByText(t.plan.claimed)).toBeVisible();
  expect(await visible(s, supplier)).toBe(404); // saying it is paid is not enough

  await signIn(a, admin, `/en/sign-in?next=/admin/subscriptions?status=claimed`);
  await expect(a.getByRole("table")).toBeVisible();
  await a.goto(`/en/admin/suppliers/${supplier}`);
  await expect(a.getByText("TR-778").first()).toBeVisible();
  await a.getByRole("button", { name: t.admin.refusePayment }).click();
  await a.getByRole("dialog").getByLabel(t.admin.why).fill("No transfer with this number.");
  await a.getByRole("dialog").getByRole("button", { name: t.admin.refusePayment }).click();
  await expect(s.getByText("No transfer with this number.")).toBeVisible({ timeout: 10_000 }); // the open page follows by itself
  await s.getByLabel(t.plan.reference).fill("TR-779");
  await s.getByRole("button", { name: t.plan.claim }).click();
  await expect(s.getByText(t.plan.claimed)).toBeVisible();
  await a.reload();
  await a.getByRole("button", { name: t.admin.confirmPayment }).click();
  await expect(a.getByText(t.admin.visible)).toBeVisible();
  await expect(s.getByText(t.plan.active, { exact: true })).toBeVisible({ timeout: 10_000 });
  expect(await visible(s, supplier)).toBe(200);
  // Months can also be written down by the admin alone. They are added to what is left.
  await a.getByRole("button", { name: t.admin.recordPayment }).click();
  await a.getByRole("dialog").getByLabel(t.admin.months).fill("2");
  await a.getByRole("dialog").getByRole("button", { name: t.admin.confirmPayment }).click();
  await expect.poll(async () => (await service.from("subscription_payments").select("months").eq("supplier_id", supplier).eq("status", "paid")).data?.length).toBe(2);
  const { data } = await service.from("supplier_subscriptions").select("current_period_end").eq("supplier_id", supplier).single();
  expect((Date.parse(data!.current_period_end) - Date.now()) / 864e5).toBeGreaterThan(87);
  await expect.poll(async () => (await mail(seller, 15_000)).subject, { timeout: 25_000 }).toBe(t.notices.title.payment_received);
});

for (const l of locales) test(`paying online with the test provider, ${l}`, async ({ page, account }) => {
  test.setTimeout(60_000);
  const seller = await account(), { supplier } = await shop(seller), t = texts[l].plan, x = texts[l].testPay;
  await service.from("supplier_subscriptions").delete().eq("supplier_id", supplier);
  await signIn(page, seller, `/${l}/sign-in?next=/supplier/plan`, l);
  const start = async () => { await page.getByRole("button", { name: t.start }).click(); await expect(page.getByRole("heading", { name: x.title })).toBeVisible(); };
  await start();
  await page.getByRole("button", { name: x.decline }).click();
  await expect(page.getByText(t.pay_failed, { exact: true })).toBeVisible();
  expect(await visible(page, supplier)).toBe(404);
  await start();
  const address = page.url();
  await page.getByRole("button", { name: x.pay, exact: true }).click();
  await expect(page.getByText(t.active, { exact: true })).toBeVisible();
  expect(await visible(page, supplier)).toBe(200);
  await page.goto(address); // the same payment cannot be made twice
  await expect(page.getByText(texts[l].errors.notFoundTitle)).toBeVisible();

  await page.goto(`/${l}/supplier/plan`);
  await page.getByRole("button", { name: t.managePayment }).click();
  await page.getByRole("button", { name: x.fail }).click();
  await expect(page.getByText(t.failedTitle)).toBeVisible();
  expect(await visible(page, supplier)).toBe(200); // grace
  await service.from("supplier_subscriptions").update({ current_period_end: "2026-12-10", grace_ends_at: "2026-12-17" }).eq("supplier_id", supplier);
  expect(await visible(page, supplier)).toBe(404); // over, without waiting for a job
  // Back inside the grace period, whatever the regular job has written down meanwhile.
  await service.from("supplier_subscriptions").update({ status: "payment_failed", grace_ends_at: new Date(Date.now() + 864e5).toISOString() }).eq("supplier_id", supplier);
  await page.reload();
  await page.getByRole("button", { name: t.updatePayment }).click();
  await page.getByRole("button", { name: x.renew }).click();
  await expect(page.getByText(t.active, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: t.cancel }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.cancel }).click();
  await expect(page.getByText(t.cancelled, { exact: true })).toBeVisible();
  expect(await visible(page, supplier)).toBe(200); // until the paid date
  await page.getByRole("button", { name: t.resume }).click();
  await expect(page.getByText(t.active, { exact: true })).toBeVisible();
});

test("nobody can fake a payment", async ({ page, account }) => {
  const [seller, other] = [await account(), await account()], { supplier } = await shop(seller);
  await shop(other);
  await service.from("supplier_subscriptions").delete().eq("supplier_id", supplier);
  const { data } = await service.from("subscription_payments").insert({ supplier_id: supplier, provider: "test", amount: 500, currency_code: "EGP", status: "started" }).select("id").single();
  const message = { id: "x", kind: "paid", ref: "r", at: new Date().toISOString(), payment: data!.id, amount: 500, currency: "EGP" };
  for (const headers of [undefined, { "x-test-signature": "00" }, { "x-test-signature": "0".repeat(64) }]) expect((await page.request.post("/api/payments/test", { data: message, headers })).status()).toBe(400);
  expect((await page.request.post("/api/payments/stripe", { data: message })).status()).toBe(404);
  expect(await visible(page, supplier)).toBe(404);
  await signIn(page, other);
  await expect(page).toHaveURL("/en");
  await page.goto(`/en/test-payment?payment=${data!.id}`);
  await expect(page.getByText(texts.en.errors.notFoundTitle)).toBeVisible();
});
