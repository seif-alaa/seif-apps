import { company, expect, locales, service, signIn, talk, test, texts, userId } from "./helpers";

for (const l of locales) test(`${l}: an admin deletes an account that asked for it`, async ({ page, browser, account }) => {
  const t = texts[l], [admin, buyer, seller] = [await account({ admin: true }), await account(), await account()];
  const { supplier } = await company(seller, "approved"), conversation = await talk(buyer, seller, supplier), id = await userId(buyer);
  await service.from("profiles").update({ display_name: `Sara ${id.slice(0, 6)}` }).eq("id", id);

  const theirs = await (await browser.newContext({ baseURL: "http://localhost:3100" })).newPage();
  await signIn(theirs, buyer, `/${l}/sign-in`, l);
  await expect(theirs).toHaveURL(`/${l}`);
  await theirs.goto(`/${l}/account`);
  await theirs.getByRole("button", { name: t.account.deleteButton }).click();
  await theirs.getByRole("dialog").getByRole("button", { name: t.account.deleteButton }).click();
  await expect(theirs.getByText(t.account.deletePendingTitle)).toBeVisible();

  await signIn(page, admin, `/${l}/admin/sign-in`, l);
  await expect(page).toHaveURL(`/${l}/admin`);
  await page.goto(`/${l}/admin/accounts`);
  const row = page.getByRole("row", { name: new RegExp(id.slice(0, 6)) });
  await row.getByRole("button", { name: t.admin.deleteAccount }).click();
  await page.getByRole("dialog").getByRole("button", { name: t.admin.deleteAccount }).click();
  await expect(row).toHaveCount(0);
  expect((await service.auth.admin.getUserById(id)).data.user).toBeNull();

  // Whoever still had the site open is out.
  await theirs.goto(`/${l}/account`);
  await expect(theirs).toHaveURL(/sign-in/);
  await theirs.context().close();
  // The other side keeps the messages, without a name.
  await page.context().clearCookies();
  await signIn(page, seller, `/${l}/sign-in`, l);
  await expect(page).toHaveURL(`/${l}`);
  await page.goto(`/${l}/supplier/messages/${conversation}`);
  await expect(page.getByText("Can you make 500 pieces by March?")).toBeVisible();
  await expect(page.getByText(t.messages.deletedName).first()).toBeVisible();
  await expect(page.getByText(t.messages.stateGone)).toBeVisible();
  // The clean-up of the test finds accounts by email, and this one is gone.
  await service.from("conversations").delete().eq("id", conversation);
  await service.from("profiles").delete().eq("id", id);
});

test("answers carry the protection headers, and scripts from elsewhere do not run", async ({ page, request }) => {
  const [a, b] = [await request.get("/en"), await request.get("/en")];
  const code = (r: typeof a) => r.headers()["content-security-policy"]!.match(/'nonce-([^']+)'/)![1];
  expect(code(a)).not.toBe(code(b));
  expect(a.headers()["content-security-policy"]).not.toContain("script-src 'self' 'unsafe-inline'");
  for (const path of ["/en", "/api/health", "/robots.txt"]) {
    const h = (await request.get(path)).headers();
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["x-frame-options"], path).toBe("DENY");
    expect(h["strict-transport-security"], path).toContain("max-age=");
  }
  await page.goto("/en");
  await page.evaluate(() => { const s = document.createElement("div"); s.innerHTML = '<img src="/none.png" onerror="window.hacked = true">'; document.body.append(s); });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => (window as { hacked?: boolean }).hacked)).toBeUndefined();
});

test("private addresses give nothing to a visitor", async ({ request, account }) => {
  const seller = await account(), { supplier } = await company(seller, "approved");
  const { data } = await service.from("supplier_documents").select("id").eq("supplier_id", supplier).single();
  expect((await request.get(`/api/files/document/${data!.id}`)).status()).toBe(404);
  expect((await request.get("/api/live")).status()).toBe(401);
  expect((await request.post("/api/supplier-files", { multipart: { target: "document" } })).status()).toBe(401);
  expect((await request.post("/api/messages", { headers: { "sec-fetch-site": "cross-site" }, multipart: { body: "x" } })).status()).toBe(403);
  expect((await request.post("/api/payments/test", { data: "{}" })).status()).toBe(400);
  expect((await request.post("/api/payments/none", { data: "{}" })).status()).toBe(404);
  const health = await request.get("/api/health");
  expect(await health.json()).toEqual({ ok: true });
  for (const path of ["/en/admin", "/en/admin/accounts", "/ar/admin/subscriptions"]) {
    // The loading screen goes out first, then the way to the sign-in page. Nothing of the page itself.
    const body = await (await request.get(path, { maxRedirects: 0 })).text();
    expect(body, path).toMatch(/http-equiv="refresh"[^>]*sign-in/);
    expect(body, path).not.toMatch(/<table|<h1/);
  }
});
