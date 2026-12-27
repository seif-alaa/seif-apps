import type { Browser, Page } from "@playwright/test";
import { expect, mail, picture, service, shop, signIn, talk, test, texts, userId } from "./helpers";

const m = texts.en.messages, r = texts.en.requests;
const enter = async (page: Page, email: string) => { await signIn(page, email); await expect(page).toHaveURL("/en"); };
/** A second person in their own browser. */
async function person(browser: Browser, email: string) {
  const page = await (await browser.newContext()).newPage();
  await enter(page, email);
  return page;
}
const write = async (page: Page, text: string) => { await page.getByLabel(m.write).fill(text); await page.getByRole("button", { name: m.send, exact: true }).click(); };
const pdf = { name: "logo.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF") };

test("a buyer and a supplier write to each other without reloading", async ({ page, browser, account }) => {
  const [seller, buyer] = [await account(), await account()], { product, word } = await shop(seller);
  await enter(page, buyer);
  await page.goto(`/en/products/${product}`);
  await page.getByRole("button", { name: m.messageSupplier }).click();
  await page.getByLabel(m.yourMessage).fill("Can you make 500 pieces?");
  await page.getByRole("button", { name: m.sendMessage }).click();
  await expect(page).toHaveURL(/\/en\/messages\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("log").getByText(`${word} cap`)).toBeVisible();

  const other = await person(browser, seller);
  await expect(other.getByRole("banner").getByRole("link", { name: /Messages 1 new/ })).toBeVisible();
  await other.goto("/en/supplier");
  await expect(other.getByText("1 buyer is waiting for your reply")).toBeVisible();
  await other.getByRole("main").getByRole("link", { name: /Test Person/ }).click();
  await expect(other.getByText("Can you make 500 pieces?")).toBeVisible();
  await expect(other.getByRole("main")).not.toContainText("@e2e.test");
  await write(other, "Yes, in 14 days.");
  await expect(page.getByText("Yes, in 14 days.")).toBeVisible();
  await write(page, "Good. Thank you.");
  await expect(other.getByText("Good. Thank you.")).toBeVisible();

  // Files: a picture is redrawn, a PDF stays a PDF, anything else is refused.
  await other.locator('input[type="file"]').setInputFiles([{ name: "sample photo.jpg", mimeType: "image/jpeg", buffer: await picture() }, pdf]);
  await other.getByRole("button", { name: m.send, exact: true }).click();
  await expect(page.getByAltText("Photo: sample photo.webp")).toBeVisible();
  await expect(page.getByRole("link", { name: "logo.pdf" })).toBeVisible();
  const file = await page.request.get((await page.getByRole("link", { name: "logo.pdf" }).getAttribute("href"))!);
  expect(file.headers()["content-disposition"]).toContain("attachment");
  await other.locator('input[type="file"]').setInputFiles({ name: "x.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") });
  await other.getByRole("button", { name: m.send, exact: true }).click();
  await expect(other.getByText(texts.en.sendErrors.fileType)).toBeVisible();

  // The next message to this supplier goes into the same conversation.
  await page.goto(`/en/products/${product}`);
  await page.getByRole("main").getByRole("link", { name: m.messageAgain }).click();
  await expect(page.getByText("Yes, in 14 days.")).toBeVisible();
  await other.context().close();
});

test("a message that fails stays and is sent once after trying again", async ({ page, account }) => {
  const [seller, buyer] = [await account(), await account()], { supplier } = await shop(seller), conversation = await talk(buyer, seller, supplier);
  await enter(page, buyer);
  await page.goto(`/en/messages/${conversation}`);
  await expect(page.getByLabel(m.write)).toBeEnabled();
  await page.context().setOffline(true);
  await write(page, "Written on the train");
  await expect(page.getByText(m.notSent)).toBeVisible();
  await page.context().setOffline(false);
  await page.reload();
  await expect(page.getByText("Written on the train")).toBeVisible();

  const saved = async () => (await service.from("messages").select("id").eq("conversation_id", conversation).eq("body", "Written on the train")).data!.length;
  // The server saves it, but its answer is lost on the way.
  await page.route("**/api/messages", async (route) => { if (route.request().method() !== "POST") return route.fallback(); await route.fetch(); await route.abort(); }, { times: 1 });
  await page.getByRole("button", { name: texts.en.common.tryAgain }).click();
  await expect.poll(saved).toBe(1);
  await expect(async () => {
    const again = page.getByRole("button", { name: texts.en.common.tryAgain });
    if (await again.isVisible()) await again.click({ timeout: 1000 }); // it may just have been sent
    await expect(page.locator(".msg-meta--out")).toHaveText([/^Sent/, /^Sent/], { timeout: 1000 });
  }).toPass();
  await expect(page.getByText("Written on the train")).toHaveCount(1);
  expect(await saved()).toBe(1);

  // A half-written message survives a reload.
  await page.getByLabel(m.write).fill("Not finished yet");
  await page.reload();
  await expect(page.getByLabel(m.write)).toHaveValue("Not finished yet");
});

test("a visitor's message is kept and sent after signing in", async ({ page, account }) => {
  const [seller, buyer] = [await account(), await account()], { product } = await shop(seller);
  await page.goto(`/en/products/${product}`);
  await page.getByRole("button", { name: m.messageSupplier }).click();
  await page.getByRole("button", { name: m.signInSend }).click();
  await expect(page.getByText(texts.en.validation.messageEmpty)).toBeVisible();
  await page.getByLabel(m.yourMessage).fill("From a visitor");
  await page.getByRole("button", { name: m.signInSend }).click();
  await expect(page.getByText("We kept your message to Nile Cap Factory")).toBeVisible();
  await page.getByLabel(texts.en.auth.email).fill(buyer);
  await page.getByLabel(texts.en.auth.password, { exact: true }).fill("wrong password");
  await page.getByRole("button", { name: texts.en.auth.signIn }).click();
  await expect(page.getByText(texts.en.errors.credentials)).toBeVisible();
  await page.getByLabel(texts.en.auth.password, { exact: true }).fill("correct horse 9");
  await page.getByRole("button", { name: texts.en.auth.signIn }).click();
  await expect(page).toHaveURL(/\/en\/messages\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("log").getByText("From a visitor")).toBeVisible();
  expect((await page.context().cookies()).some((c) => c.name === "drafts")).toBe(false);
});

test("a visitor's message is kept through creating an account", async ({ page, account, address }) => {
  const seller = await account(), { supplier } = await shop(seller), email = address();
  await page.goto(`/en/suppliers/${supplier}`);
  await page.getByRole("button", { name: m.messageSupplier }).click();
  await page.getByLabel(m.yourMessage).fill("I am new here");
  await page.getByRole("button", { name: m.signInSend }).click();
  await page.getByRole("main").getByRole("link", { name: texts.en.auth.createOne }).click();
  await page.getByLabel(texts.en.auth.name).fill("New Buyer");
  await page.getByLabel(texts.en.auth.email).fill(email);
  await page.getByLabel(texts.en.auth.password, { exact: true }).fill("correct horse 9");
  await page.getByRole("checkbox", { name: /terms/ }).check();
  await page.getByRole("button", { name: texts.en.auth.signUp }).click();
  await expect(page).toHaveURL(/check-email/);
  await page.goto((await mail(email)).path);
  await page.getByRole("main").getByRole("button").first().click();
  await expect(page.getByRole("log").getByText("I am new here")).toBeVisible();
});

test("a message is announced by email, without its text", async ({ page, account }) => {
  test.setTimeout(60_000);
  const [seller, buyer] = [await account(), await account()], { supplier } = await shop(seller);
  const conversation = await talk(buyer, seller, supplier), me = await userId(buyer);
  // The two minutes that collect several messages into one email are over.
  await service.from("notification_deliveries").update({ next_attempt_at: new Date(Date.now() - 1000).toISOString() }).in("notification_id", (await service.from("notifications").select("id").eq("user_id", me)).data!.map((n) => n.id));
  const got = await mail(buyer, 30_000);
  expect(got.subject).toBe("Nile Cap Factory sent you a message");
  expect(got.html).not.toContain("التصميم");
  expect(got.path).toBe(`/en/messages/${conversation}`);

  await enter(page, buyer);
  await page.goto("/en/account");
  await page.getByLabel(texts.en.account.emails_messages).uncheck();
  await page.getByRole("button", { name: texts.en.account.emailsSave }).click();
  await expect(page.getByText(texts.en.account.emailsSaved)).toBeVisible();
  expect((await service.from("notification_preferences").select("enabled").eq("user_id", me).eq("topic", "messages").eq("channel", "email").single()).data!.enabled).toBe(false);
  // Notifications on the site stay.
  await page.goto("/en/notifications");
  await page.getByRole("button", { name: texts.en.notices.markAll }).click();
  await expect(page.getByRole("button", { name: texts.en.notices.markAll })).toBeHidden();
  await page.getByRole("main").getByRole("link", { name: /Nile Cap Factory/ }).click();
  await expect(page).toHaveURL(`/en/messages/${conversation}`);
});

test("blocking, reporting and what an admin may read", async ({ page, browser, account }) => {
  const [seller, buyer, boss, stranger] = [await account(), await account(), await account({ admin: true }), await account()], { supplier } = await shop(seller), conversation = await talk(buyer, seller, supplier);
  const [admin, other] = [await person(browser, boss), await person(browser, stranger)];
  for (const [who, path] of [[admin, "messages"], [other, "messages"], [other, "supplier/messages"]] as const) {
    await who.goto(`/en/${path}/${conversation}`);
    await expect(who.getByText("Can you make 500 pieces")).toHaveCount(0);
    expect((await who.request.get(`/api/messages?conversation=${conversation}&locale=en`)).status()).toBe(404);
  }
  await enter(page, buyer);
  await page.goto(`/en/messages/${conversation}`);
  await page.getByRole("button", { name: m.more }).click();
  await page.getByRole("menuitem", { name: m.block }).click();
  await page.getByRole("dialog").getByRole("button", { name: m.block }).click();
  await expect(page.getByText(m.stateBlockedByMe)).toBeVisible();
  await expect(page.getByPlaceholder(m.paused)).toBeDisabled();
  await page.getByRole("button", { name: m.more }).click();
  await page.getByRole("menuitem", { name: m.unblock }).click();
  await page.getByRole("dialog").getByRole("button", { name: m.unblock }).click();
  await expect(page.getByPlaceholder(m.write)).toBeEnabled();

  await page.getByRole("button", { name: m.more }).click();
  await page.getByRole("menuitem", { name: m.report }).click();
  await page.getByRole("button", { name: m.reportSend }).click();
  await expect(page.getByText(texts.en.validation.choose)).toBeVisible();
  await page.getByLabel(m.reason).selectOption("fraud");
  await page.getByLabel(m.details).fill("They want the money first.");
  await page.getByRole("button", { name: m.reportSend }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  const report = (await service.from("conversation_reports").select("id").eq("conversation_id", conversation).single()).data!.id;
  const reads = async () => (await service.from("admin_log").select("id").eq("action", "conversation_read").eq("target_id", conversation)).data!.length;
  await admin.goto(`/en/admin/reports/${report}`);
  await expect(admin.getByText("They want the money first.")).toBeVisible();
  await expect(admin.getByText("Can you make 500 pieces")).toHaveCount(0);
  expect(await reads()).toBe(0);
  await admin.getByRole("button", { name: m.readButton }).click();
  await expect(admin.getByText("Can you make 500 pieces")).toBeVisible();
  expect(await reads()).toBe(1);
  await admin.getByRole("button", { name: m.closeBoth }).click();
  await admin.getByRole("dialog").getByRole("button", { name: m.closeBoth }).click();
  await expect(admin.getByText(m.privateAgain)).toBeVisible();
  await expect(page.getByText(m.stateClosed)).toBeVisible();
  await admin.getByRole("button", { name: m.reopen }).click();
  await expect(admin.getByRole("button", { name: m.reopen })).toBeHidden();
  await expect(page.getByPlaceholder(m.write)).toBeEnabled();
  await admin.context().close(); await other.context().close();
});

test("a sourcing request goes from a visitor to a supplier and back", async ({ page, browser, account }) => {
  test.setTimeout(60_000);
  const [seller, buyer, boss, stranger] = [await account(), await account(), await account({ admin: true }), await account()], { supplier, word } = await shop(seller), thing = [...word].reverse().join(""), product = `${thing} aprons`;
  await service.from("supplier_texts").update({ display_name: `${word} Factory` }).eq("supplier_id", supplier).eq("locale", "en");
  await page.goto(`/en/search?q=${thing}+aprons`);
  await page.getByRole("main").getByRole("link", { name: r.tellUs }).click();
  await expect(page.getByLabel(r.product, { exact: true })).toHaveValue(product);
  await page.getByLabel(r.neededBy).fill("2020-01-01");
  await page.getByLabel(r.quantity).fill("200");
  await page.getByRole("button", { name: r.signInSend }).click();
  await expect(page.getByText(texts.en.validation.dateFuture)).toBeVisible();
  await page.getByLabel(r.neededBy).fill("2099-01-01");
  await page.getByRole("button", { name: r.signInSend }).click();
  await expect(page.getByText(m.keptRequest)).toBeVisible();
  await page.getByLabel(texts.en.auth.email).fill(buyer);
  await page.getByLabel(texts.en.auth.password, { exact: true }).fill("correct horse 9");
  await page.getByRole("button", { name: texts.en.auth.signIn }).click();
  await expect(page.getByText(r.sentTitle)).toBeVisible();
  const url = new URL(page.url()).pathname, id = url.split("/").pop()!;
  await page.locator('input[type="file"]').setInputFiles({ name: "sketch.jpg", mimeType: "image/jpeg", buffer: await picture() });
  await expect(page.getByRole("link", { name: "sketch.webp" })).toBeVisible();
  const file = (await page.getByRole("link", { name: "sketch.webp" }).getAttribute("href"))!;

  // Private: not for other people, and not for a supplier we did not choose.
  const [other, shopkeeper, admin] = [await person(browser, stranger), await person(browser, seller), await person(browser, boss)];
  await other.goto(url);
  await expect(other.getByRole("heading", { level: 1 })).toHaveText(texts.en.errors.notFoundTitle);
  expect((await other.request.get(file)).status()).toBe(404);
  expect((await shopkeeper.request.get(file)).status()).toBe(404);

  await admin.goto(`/en/admin/requests/${id}?q=${word}`);
  await admin.getByRole("button", { name: r.match }).first().click();
  await expect(admin.getByRole("button", { name: r.unmatch })).toBeVisible();
  await shopkeeper.goto("/en/notifications");
  await shopkeeper.getByRole("main").getByRole("link", { name: new RegExp(product) }).click();
  await expect(shopkeeper.getByRole("heading", { level: 1 })).toHaveText(product);
  await expect(shopkeeper.getByRole("main")).not.toContainText(buyer);
  await expect(shopkeeper.getByRole("main")).not.toContainText("Test Person");
  await shopkeeper.getByLabel(m.yourAnswer).fill("We can make these in 20 days.");
  await shopkeeper.getByRole("button", { name: m.sendMessage }).click();
  await expect(shopkeeper).toHaveURL(/\/en\/supplier\/messages\//);
  await expect(page.getByRole("link", { name: r.openAnswer })).toBeVisible(); // the open page follows by itself
  await page.getByRole("link", { name: r.openAnswer }).click();
  await expect(page.getByText("We can make these in 20 days.")).toBeVisible();
  for (const p of [other, shopkeeper, admin]) await p.context().close();
});
