import { company, expect, locales, picture, service, shop, signIn, test, texts } from "./helpers";

test("a supplier publishes, an admin approves and starts a plan, buyers find it in both languages", async ({ browser, account }) => {
  test.setTimeout(90_000);
  const [seller, admin, buyer] = [await account(), await account({ admin: true }), await account()];
  const { supplier } = await company(seller, "approved"), t = texts.en, open = async () => (await browser.newContext({ extraHTTPHeaders: { "x-forwarded-for": `10.9.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}` } })).newPage();
  const [s, a, b] = [await open(), await open(), await open()];

  await signIn(s, seller, "/en/sign-in?next=/supplier/products");
  await expect(s.getByText(t.products.noPlanTitle)).toBeVisible();
  await s.getByRole("link", { name: t.products.add }).click();
  await s.getByLabel(t.products.nameAr).fill("قبعة زعفران مقواة");
  await s.getByLabel(t.products.priceMin).first().fill("oops");
  await s.getByRole("button", { name: t.products.saveNew }).click();
  await expect(s.getByText(t.validation.price)).toBeVisible();
  await expect(s.getByLabel(t.products.nameAr)).toHaveValue("قبعة زعفران مقواة"); // nothing typed is lost
  await s.getByLabel(t.products.priceMin).first().fill("");
  await s.getByLabel(t.products.category).selectOption({ label: "Caps" });
  await s.getByLabel("Embroidery").check();
  await s.getByRole("button", { name: t.products.saveNew }).click();
  await expect(s).toHaveURL(/products\/[0-9a-f-]{36}$/);
  const id = s.url().split("/").pop()!;
  // MOQ is needed before publishing. The change is kept as a draft.
  await s.getByRole("button", { name: t.products.sendReview }).click();
  await expect(s.getByText(t.validation.moqRequired)).toBeVisible();
  await s.getByLabel(t.products.moq, { exact: true }).fill("١٥٠");
  const input = s.locator('input[data-target="product"]');
  await input.setInputFiles([{ name: "front.jpg", mimeType: "image/jpeg", buffer: await picture() }]);
  await expect(s.getByText(t.products.mainPhoto)).toBeVisible();
  // Delivery alone would look like the whole time, so the lead time is asked for.
  const days = (group: string) => s.getByRole("group", { name: group });
  await days(t.products.deliveryTitle).getByLabel(t.products.priceMin).fill("3");
  await days(t.products.deliveryTitle).getByLabel(t.products.priceMax).fill("٥");
  await s.getByRole("button", { name: t.products.sendReview }).click();
  await expect(s.getByText(t.validation.leadFirst)).toBeVisible();
  await expect(days(t.products.deliveryTitle).getByLabel(t.products.priceMax)).toHaveValue("٥");
  await days(t.products.leadTitle).getByLabel(t.products.priceMin).fill("14");
  await days(t.products.leadTitle).getByLabel(t.products.priceMax).fill("21");
  await s.getByRole("button", { name: t.products.sendReview }).click();
  await expect(s.getByText(t.products.waitingNote)).toBeVisible();

  await signIn(a, admin, "/en/sign-in?next=/admin/products?status=waiting");
  await expect(a.getByRole("table")).toBeVisible();
  await a.goto(`/en/admin/products/${id}`);
  await a.getByRole("button", { name: t.admin.productApprove }).click();
  await expect(a.getByText(t.products.live, { exact: true })).toBeVisible();
  // Approved, but without a plan nobody sees it.
  expect((await b.goto(`/en/products/${id}`))!.status()).toBe(404);
  await a.goto(`/en/admin/suppliers/${supplier}`);
  await a.getByRole("button", { name: t.admin.planChange }).click();
  await a.getByRole("dialog").getByRole("button", { name: t.admin.planSave }).click();
  await expect(a.getByText(t.admin.visible)).toBeVisible();

  // Spelled another way: ه for ة, no hamza or vowel marks. The Arabic name shows on the English page too.
  await b.goto("/ar");
  await b.getByRole("searchbox", { name: texts.ar.home.placeholder }).fill("قبعه زعفران");
  await b.getByRole("button", { name: texts.ar.common.search, exact: true }).click();
  await expect(b).toHaveURL(/\/ar\/search\?q=/);
  await expect(b.getByRole("link", { name: "قبعة زعفران مقواة" })).toBeVisible();
  await b.goto(`/en/search?q=${encodeURIComponent("زعفرن")}`); // a typo
  await expect(b.getByText(t.catalog.similar)).toBeVisible();
  await expect(b.getByText(t.catalog.askSupplier)).toBeVisible();
  await b.getByRole("link", { name: "قبعة زعفران مقواة" }).click();
  await expect(b.getByRole("heading", { level: 1 })).toHaveText("قبعة زعفران مقواة");
  await expect(b.getByText("150 pcs").first()).toBeVisible();
  const image = await b.locator(".photo img").first().getAttribute("src");
  expect((await b.request.get(image!)).headers()["content-type"]).toBe("image/webp");

  // Saving asks for an account and comes back to the product.
  await b.getByRole("button", { name: t.catalog.saveProduct }).click();
  await expect(b).toHaveURL(/sign-in\?next=/);
  await b.getByLabel(t.auth.email).fill(buyer);
  await b.getByLabel(t.auth.password, { exact: true }).fill("correct horse 9");
  await b.getByRole("button", { name: t.auth.signIn }).click();
  await expect(b).toHaveURL(`/en/products/${id}`);
  await expect(b.getByText("17–26")).toBeVisible(); // 14–21 days to make and 3–5 to deliver
  await b.getByRole("button", { name: t.catalog.saveProduct }).click();
  await expect(b.getByRole("button", { name: t.catalog.savedButton })).toBeVisible();
  await b.goto("/en/saved?view=products");
  await expect(b.getByRole("link", { name: "قبعة زعفران مقواة" })).toBeVisible();
  // One visitor counts once a day.
  await expect.poll(async () => (await service.from("product_views").select("views").eq("product_id", id)).data).toEqual([{ views: 1 }]);

  // An admin hides it: gone at once, with its photo.
  await a.goto(`/en/admin/products/${id}`);
  await a.getByRole("button", { name: t.admin.productHide }).click();
  await a.getByRole("dialog").getByLabel(t.admin.why).fill("The photo shows another brand.");
  await a.getByRole("dialog").getByRole("button", { name: t.admin.productHide }).click();
  await expect(a.getByRole("button", { name: t.admin.productUnhide })).toBeVisible();
  expect((await b.goto(`/en/products/${id}`))!.status()).toBe(404);
  expect((await b.request.get(image!)).status()).toBe(404);
  await b.goto("/en/saved?view=products");
  await expect(b.getByText("1 saved item is not available right now.")).toBeVisible();
  await s.goto(`/en/supplier/products/${id}`);
  await expect(s.getByText("The photo shows another brand.")).toBeVisible();
  await a.getByRole("button", { name: t.admin.productUnhide }).click();
  await expect(a.getByRole("button", { name: t.admin.productHide }).first()).toBeVisible();
  expect((await b.goto(`/en/suppliers/${supplier}`))!.status()).toBe(200);
  // The plan ends: supplier and product disappear.
  await a.goto(`/en/admin/suppliers/${supplier}`);
  await a.getByRole("button", { name: t.admin.planEnd }).click();
  await a.getByRole("dialog").getByRole("button", { name: t.admin.planEnd }).click();
  await expect(a.getByText(t.admin.notVisible, { exact: true })).toBeVisible();
  for (const path of [`/en/suppliers/${supplier}`, `/en/products/${id}`]) expect((await b.goto(path))!.status()).toBe(404);
});

for (const l of locales) test(`filters live in the address, ${l}`, async ({ page, account }) => {
  const { word, supplier } = await shop(await account()), t = texts[l];
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(`/${l}/search?q=${word}`);
  const card = page.locator(".product-card"), panel = page.locator("form.filters");
  await expect(card).toHaveCount(1);
  await panel.getByLabel(t.track.own_factory).check();
  await expect(page).toHaveURL(/made=own_factory/);
  await panel.getByLabel(`${t.filters.moq}: ${t.common.to}`).fill("١٠٠");
  await expect(page).toHaveURL(/moqTo=/);
  await expect(page.getByText(t.catalog.noMatch)).toBeVisible();
  await page.reload();
  await expect(panel.getByLabel(t.track.own_factory)).toBeChecked();
  await page.getByRole("link", { name: t.catalog.remove_moq }).click();
  await expect(card).toHaveCount(1);
  await expect(panel.getByLabel(`${t.filters.moq}: ${t.common.to}`)).toHaveValue("");
  await expect(page).toHaveURL(/made=own_factory/);
  // Prices compare only within one currency.
  await panel.getByLabel(`${t.filters.price}: ${t.common.to}`).fill("5");
  await expect(page.getByText(t.catalog.noMatch)).toBeVisible();
  await panel.getByLabel(t.filters.currency).selectOption("USD");
  await expect(card).toHaveCount(1);
  await page.getByLabel(t.filters.sort, { exact: true }).waitFor({ state: "detached" }); // one result has no order
  // Suspended: gone from search and both pages at once.
  await service.from("supplier_state").update({ suspended_at: new Date().toISOString(), suspended_reason: "Test" }).eq("supplier_id", supplier);
  await page.reload();
  await expect(card).toHaveCount(0);
  expect((await page.goto(`/${l}/suppliers/${supplier}`))!.status()).toBe(404);
});

test("filters on a phone", async ({ page, account }) => {
  const { word } = await shop(await account()), t = texts.en;
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/en/search?q=${word}`);
  await page.getByRole("button", { name: t.filters.title }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Cairo").check();
  await dialog.getByRole("button", { name: "Show 1 product" }).click();
  await expect(page.getByRole("button", { name: "Filters (1)" })).toBeVisible();
  await expect(page).toHaveURL(/city=cairo/);
});

test("search works before scripts load, and shows only public things to search engines", async ({ browser, request, account }) => {
  const { word, product, supplier } = await shop(await account()), page = await (await browser.newContext({ javaScriptEnabled: false })).newPage();
  await page.goto(`/en/search?q=${word}`);
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await page.goto("/en/search?category=caps");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/en\/search\?category=caps$/);
  await page.goto(`/en/products/${product}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(`${word} cap`);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", "Cotton twill with a curved peak.");
  const map = async () => (await request.get("/sitemap.xml")).text();
  expect(await map()).toContain(`/ar/products/${product}`);
  await service.from("supplier_subscriptions").update({ current_period_end: "2026-01-01T00:00:00Z" }).eq("supplier_id", supplier);
  const after = await map();
  expect(after).not.toContain(product);
  expect(after).not.toContain(supplier);
});

test("product photos need a member of the company", async ({ page, account }) => {
  const [mine, other] = [await account(), await account()], { product } = await shop(mine);
  await company(other, "approved");
  await signIn(page, other);
  await expect(page).toHaveURL("/en");
  const send = async () => (await page.request.post("/api/supplier-files", { headers: { "sec-fetch-site": "same-origin" }, multipart: { target: "product", product, file: { name: "a.jpg", mimeType: "image/jpeg", buffer: await picture() } } })).status();
  expect(await send()).not.toBe(200);
  const { count } = await service.from("product_photos").select("id", { count: "exact", head: true }).eq("product_id", product);
  expect(count).toBe(0);
});

test("the tab bar never covers the focused link", async ({ page, account }) => {
  await shop(await account());
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/en");
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press("Tab");
    const covered = await page.evaluate(() => {
      const bar = document.querySelector(".tabbar")!, el = document.activeElement!;
      return !bar.contains(el) && el !== document.body && el.getBoundingClientRect().bottom > bar.getBoundingClientRect().top + 1 ? el.outerHTML.slice(0, 120) : null;
    });
    expect(covered).toBeNull();
  }
});
