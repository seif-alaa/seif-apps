import { expect, locales, mail, password, service, signIn, test, texts } from "./helpers";

for (const l of locales) {
  const t = texts[l];
  test(`${l}: buyer signs up, confirms by email and edits their details`, async ({ page, address }) => {
    const email = address();
    await page.goto(`/${l}/sign-up`);
    await page.getByLabel(t.auth.name).fill("Sara Adel");
    await page.getByLabel(t.auth.email).fill(email);
    await page.getByLabel(t.auth.password, { exact: true }).fill(password);
    await page.getByRole("checkbox").last().check();
    await page.getByRole("button", { name: t.auth.signUp }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.auth.checkTitle);

    const m = await mail(email);
    expect(m.subject).toBe(t.emails.confirmationSubject);
    expect(m.html).toContain(l === "ar" ? 'dir="rtl"' : 'dir="ltr"');
    await page.goto(m.path);
    await page.getByRole("button", { name: t.auth.confirmButton }).click();
    await expect(page).toHaveURL(`/${l}`);

    await page.goto(`/${l}/account`);
    await expect(page.getByLabel(t.auth.name)).toHaveValue("Sara Adel");
    await page.getByLabel(t.account.phone).fill("+20 100 123 4567");
    await page.getByRole("button", { name: t.common.save }).click();
    await expect(page.getByText(t.account.saved)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel(t.account.phone)).toHaveValue("+20 100 123 4567");
    // The same link does not work twice.
    await page.goto(m.path);
    await page.getByRole("button", { name: t.auth.confirmButton }).click();
    await expect(page.getByText(t.errors.link)).toBeVisible();
  });

  test(`${l}: supplier signs up and creates a company`, async ({ page, address }) => {
    const email = address();
    await page.goto(`/${l}/supplier/sign-up`);
    await page.getByLabel(t.auth.name).fill("Omar");
    await page.getByLabel(t.auth.email).fill(email);
    await page.getByLabel(t.auth.password, { exact: true }).fill(password);
    await page.getByRole("checkbox").last().check();
    await page.getByRole("button", { name: t.auth.signUp }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(t.auth.checkTitle);
    await page.goto((await mail(email)).path);
    await page.getByRole("button", { name: t.auth.confirmButton }).click();
    await expect(page).toHaveURL(`/${l}/supplier/start`);
    await page.getByLabel(t.supplier.company).fill("Nile <b>Caps</b>");
    await page.getByRole("button", { name: t.supplier.startButton }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Nile <b>Caps</b>");
    await expect(page.getByRole("cell", { name: t.supplier.owner })).toBeVisible();
  });
}

test("a mistake keeps everything typed and moves to the field", async ({ page }) => {
  await page.goto("/en/sign-up");
  await page.getByLabel("Your name").fill("Sara");
  await page.getByLabel("Work email").fill("sara@");
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByText(texts.en.validation.email)).toBeVisible();
  await expect(page.getByText(texts.en.validation.terms)).toBeVisible();
  await expect(page.getByLabel("Your name")).toHaveValue("Sara");
  await expect(page.getByLabel("Work email")).toHaveValue("sara@");
  await expect(page.getByLabel("Password", { exact: true })).toHaveValue(password);
  await expect(page.getByLabel("Work email")).toBeFocused();
});

test("sign-up answers the same for an email that already has an account", async ({ page, account }) => {
  const email = await account();
  await page.goto("/en/sign-up");
  await page.getByLabel("Your name").fill("Someone");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("checkbox").last().check();
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
});

test("one person buys and sells with the same account", async ({ page, account }) => {
  await signIn(page, await account());
  await expect(page).toHaveURL("/en");
  await page.goto("/en/account");
  await page.getByRole("link", { name: "Start a supplier company" }).click();
  await page.getByLabel("Company name").fill("Both Ways Ltd");
  await page.getByRole("button", { name: "Create company" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Both Ways Ltd");
  await page.goto("/en/account");
  await expect(page.getByRole("link", { name: "Open supplier area" })).toBeVisible();
});

test("admin pages: closed to visitors and users, open to admins", async ({ browser, account }) => {
  const [user, admin] = [await account(), await account({ admin: true })];
  const [a, b] = await Promise.all([browser.newPage(), browser.newPage()]);
  await a.goto("/en/admin");
  await expect(a).toHaveURL(/\/en\/admin\/sign-in/);
  await signIn(a, user, "/en/admin/sign-in");
  await expect(a.getByText(texts.en.errors.credentials)).toBeVisible();
  await signIn(a, user);
  await expect(a).toHaveURL("/en");
  await a.goto("/en/admin");
  await expect(a.getByText(texts.en.errors.notFoundTitle)).toBeVisible();
  await signIn(b, admin, "/en/admin/sign-in");
  await expect(b.getByRole("heading", { level: 1 })).toHaveText("Admin");
});

test("private pages ask for sign-in, then return to the page", async ({ page, account }) => {
  const email = await account();
  await page.goto("/en/account");
  await expect(page).toHaveURL("/en/sign-in?next=%2Faccount");
  await signIn(page, email, "/en/sign-in?next=%2Faccount");
  await expect(page).toHaveURL("/en/account");
});

test("sign-in never leaves the site", async ({ page, account }) => {
  await signIn(page, await account(), "/en/sign-in?next=//evil.test/x");
  await expect(page).toHaveURL("/en");
});

test("the session cookie is hidden from scripts", async ({ page, context, account }) => {
  await signIn(page, await account());
  await expect(page).toHaveURL("/en");
  const cookies = (await context.cookies()).filter((c) => c.name.startsWith("sb-"));
  expect(cookies.length).toBeGreaterThan(0);
  expect(cookies.every((c) => c.httpOnly)).toBe(true);
});

test("a forgotten password is replaced", async ({ page, account }) => {
  const email = await account();
  await page.goto("/en/forgot-password");
  await page.getByLabel("Work email").fill(email);
  await page.getByRole("button", { name: "Send the link" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Check your email");
  await page.goto((await mail(email)).path);
  await page.getByRole("button", { name: "Continue" }).click();
  await page.getByLabel("New password").fill("another good one 2");
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL("/en/account");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL("/en");
  await signIn(page, email);
  await expect(page.getByText(texts.en.errors.credentials)).toBeVisible();
});

test("an account without accepted terms is asked first", async ({ page, account }) => {
  await signIn(page, await account({ terms: false }), "/en/sign-in?next=/account");
  await expect(page).toHaveURL(/accept-terms/);
  await page.getByRole("button", { name: "Accept and continue" }).click();
  await expect(page).toHaveURL("/en/account");
});

test("deletion can be requested, seen by an admin, and cancelled", async ({ page, browser, account }) => {
  const [email, boss] = [await account(), await account({ admin: true })];
  await signIn(page, email, "/en/sign-in?next=/account");
  await page.getByRole("button", { name: "Ask to delete my account" }).click();
  const reason = `Closing ${email}`;
  await page.getByLabel("Why are you leaving?").fill(reason);
  await page.getByRole("dialog").getByRole("button", { name: "Ask to delete my account" }).click();
  await expect(page.getByText("You asked us to delete this account.")).toBeVisible();
  const admin = await browser.newPage();
  await signIn(admin, boss, "/en/admin/sign-in?next=/admin/accounts");
  await expect(admin.getByText(reason)).toBeVisible();
  await page.getByRole("button", { name: "Cancel the request" }).click();
  await expect(page.getByRole("button", { name: "Ask to delete my account" })).toBeVisible();
});

test("password guessing is stopped", async ({ page, account }) => {
  const email = await account();
  await page.goto("/en/sign-in");
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("wrong wrong 1");
  for (let i = 0; i < 9; i++) {
    const answer = page.waitForResponse((r) => r.request().method() === "POST");
    await page.getByRole("button", { name: "Sign in" }).click();
    await answer;
    await expect(page.getByRole("button", { name: "Sign in" })).not.toHaveAttribute("aria-busy", "true");
  }
  await expect(page.getByText(texts.en.errors.tooMany)).toBeVisible();
});

test("the public API refuses what the site refuses", async ({ request, account }) => {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!, apikey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
  const email = await account();
  const { access_token, user } = await (await request.post(`${url}/auth/v1/token?grant_type=password`, { headers: { apikey }, data: { email, password } })).json();
  const headers = { apikey, authorization: `Bearer ${access_token}` };
  expect((await request.post(`${url}/rest/v1/admins`, { headers, data: { user_id: user.id } })).status()).toBe(403);
  await request.put(`${url}/auth/v1/user`, { headers, data: { data: { role: "admin", is_admin: true } } });
  expect(await (await request.get(`${url}/rest/v1/admins`, { headers })).json()).toEqual([]);
  expect(await (await request.get(`${url}/rest/v1/profiles?select=id`, { headers })).json()).toEqual([{ id: user.id }]);
  expect((await request.get(`${url}/rest/v1/profiles`, { headers: { apikey } })).status()).toBe(401);
  const { count } = await service.from("admins").select("*", { count: "exact", head: true }).eq("user_id", user.id);
  expect(count).toBe(0);
});

test("a mistake shown while the button is pressed does not lose the click", async ({ page }) => {
  await page.goto("/en/sign-in");
  await page.getByLabel(texts.en.auth.email).fill("not an email");
  const button = page.getByRole("main").getByRole("button", { name: texts.en.auth.signIn });
  await button.scrollIntoViewIfNeeded();
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 2); // its top edge, which moves away first
  await page.mouse.down();
  await page.waitForTimeout(150);
  expect((await button.boundingBox())!.y).toBe(box.y);
  await page.mouse.up();
  await expect(page.getByText(texts.en.errors.fields)).toBeVisible();
});
