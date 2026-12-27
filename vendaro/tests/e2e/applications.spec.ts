import { company, expect, openSlot, picture, service, signIn, test, texts } from "./helpers";

const t = texts.en;
test("a supplier applies, answers, is interviewed, checked and approved, then changes a detail", async ({ browser, account }) => {
  test.setTimeout(120_000);
  const name = `Delta Caps ${Date.now().toString(36)}${Math.floor(Math.random() * 1e6)}`; // copies of this test may run together
  const [owner, boss] = [await account(), await account({ admin: true })];
  const [s, a] = await Promise.all([browser.newPage(), browser.newPage()]);
  await signIn(s, owner, "/en/supplier/sign-in");
  await s.getByLabel(t.supplier.company).fill(name);
  await s.getByRole("button", { name: t.supplier.startButton }).click();
  await s.getByRole("link", { name: t.application.continue }).click();
  await expect(s.getByRole("button", { name: t.application.send })).toHaveCount(0);

  await s.getByRole("link", { name: `Edit: ${t.application.company}` }).click();
  await s.getByLabel(t.application.legalName).fill("Delta Caps LLC");
  await s.getByLabel(t.application.track).selectOption("own_factory");
  await s.getByLabel(t.application.city).selectOption({ label: "Cairo" });
  await s.getByLabel("Name", { exact: true }).fill("Omar");
  await s.getByLabel("Email", { exact: true }).fill("not an email");
  await s.getByLabel("Phone", { exact: true }).fill("٠١٠٠ ٠٠٠ ٠٠٠٠");
  await s.getByRole("button", { name: t.application.saveBack }).click();
  await expect(s.getByText(t.errors.fields)).toBeVisible(); // the answer from the server
  await expect(s.getByText(t.validation.email)).toBeVisible();
  await expect(s.getByLabel(t.application.track)).toHaveValue("own_factory"); // choices survive a failed save
  await s.getByLabel("Email", { exact: true }).fill("omar@delta.test");
  await s.getByRole("button", { name: t.application.saveBack }).click();

  await s.getByRole("link", { name: `Edit: ${t.application.production}` }).click();
  await s.getByLabel("Caps", { exact: true }).check();
  await s.getByLabel(t.application.moqMin).fill("١٬٢٠٠");
  await s.getByLabel(t.application.moqMax).fill("100");
  await s.getByLabel(t.application.leadMin).fill("10");
  await s.getByLabel(t.application.leadMax).fill("20");
  await s.getByLabel(t.application.factoryAddress).fill("1 Factory Road");
  await s.getByLabel(t.application.machines).fill("10 machines");
  await s.getByLabel(t.application.capacity).fill("9,000");
  await s.getByRole("button", { name: t.application.saveBack }).click();
  await expect(s.getByText(t.validation.range)).toBeVisible();
  await expect(s.getByLabel("Caps", { exact: true })).toBeChecked();
  await s.getByLabel(t.application.moqMax).fill("5000");
  await s.getByRole("button", { name: t.application.saveBack }).click();

  await s.getByRole("link", { name: `Edit: ${t.application.files}` }).click();
  const photo = { name: "cap.jpg", mimeType: "image/jpeg", buffer: await picture() };
  await s.locator('input[data-target="sample"]').setInputFiles([{ name: "fake.jpg", mimeType: "image/jpeg", buffer: Buffer.from("<script>alert(1)</script>") }, photo]);
  await expect(s.getByText(t.files.type)).toBeVisible();
  await expect(s.getByRole("img", { name: "Photo 1" })).toHaveCount(1);
  await s.locator('input[data-target="factory"]').setInputFiles(photo);
  await expect(s.getByRole("img", { name: "Photo 1" })).toHaveCount(2);
  await s.locator('input[data-target="document"]').setInputFiles({ name: "register.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF") });
  await expect(s.getByRole("link", { name: "Open Commercial register" })).toBeVisible();
  const files = await s.locator("a.photo, .lines a.link").evaluateAll((all) => all.map((x) => x.getAttribute("href")!));
  expect(files).toHaveLength(3);
  for (const f of files) expect((await s.request.get(f)).status()).toBe(200);
  await s.getByRole("link", { name: t.application.back }).click();
  await s.getByRole("button", { name: t.application.send }).click();
  await expect(s.getByRole("heading", { name: t.supplier.appliedTitle })).toBeVisible();
  await s.goto("/en/supplier/application/company");
  await expect(s).toHaveURL("/en/supplier/application"); // locked

  // Someone else's files stay closed, signed in or not.
  const other = await browser.newPage();
  for (const f of files) expect((await other.request.get(f)).status()).toBe(404);
  const rival = await account();
  await company(rival, "draft");
  await signIn(other, rival);
  await expect(other).toHaveURL("/en");
  for (const f of files) expect((await other.request.get(f)).status()).toBe(404);

  await signIn(a, boss, "/en/admin/sign-in");
  const { data: row } = await service.from("supplier_texts").select("supplier_id, suppliers(applications(id))").eq("display_name", name).order("supplier_id").limit(1).single();
  const id = (row as unknown as { suppliers: { applications: { id: string }[] } }).suppliers.applications[0]!.id;
  await expect(a.getByRole("heading", { level: 1 })).toHaveText("Admin");
  await a.goto(`/en/admin/applications/${id}`);
  for (const f of files) expect((await a.request.get(f)).status()).toBe(200);
  await a.getByLabel(t.admin.askLabel).fill("Which tax office?");
  await a.getByRole("button", { name: t.admin.askButton }).click();
  await expect(a.getByText("You asked: Which tax office?")).toBeVisible();

  await s.goto("/en/supplier");
  await expect(s.getByText("Which tax office?")).toBeVisible();
  await s.getByRole("link", { name: t.supplier.infoButton }).click();
  await s.getByLabel(t.application.answerTitle).fill("Nasr City");
  await s.getByRole("button", { name: t.application.sendAnswer }).click();
  await expect(s.getByRole("heading", { name: t.supplier.appliedTitle })).toBeVisible();

  await a.reload();
  await expect(a.getByText("Answer: Nasr City")).toBeVisible();
  await a.getByRole("button", { name: t.admin.invite, exact: true }).click();
  await expect(a.getByText(t.admin.notBooked)).toBeVisible();
  const slotAt = 60 * 24 * (30 + Math.floor(Math.random() * 3000)) + Math.floor(Math.random() * 1440); // a day of its own
  await openSlot(boss, slotAt);
  const day = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric" }).format(Date.now() + slotAt * 60_000);
  await s.goto("/en/supplier/interview");
  await expect(s.getByRole("button", { name: t.interview.book })).toBeDisabled();
  await s.getByRole("group", { name: day }).locator(".chip").first().click();
  await s.getByRole("button", { name: t.interview.book }).click();
  await expect(s.getByRole("heading", { name: t.supplier.bookedTitle })).toBeVisible();

  await a.reload();
  await a.getByLabel(t.admin.checkNote).fill("SECRET NOTE one");
  await a.getByRole("button", { name: t.admin.passInterview }).click();
  await a.getByRole("button", { name: t.admin.passQuality }).click();
  await expect(a.getByText(t.validation.note)).toBeVisible();
  await a.getByLabel(t.admin.checkNote).fill("SECRET NOTE two");
  await a.getByRole("button", { name: t.admin.passQuality }).click();
  await a.getByRole("button", { name: t.admin.approve, exact: true }).click();
  await expect(a.getByRole("link", { name: t.admin.openSupplier })).toBeVisible();

  await s.goto("/en/supplier");
  await expect(s.getByRole("heading", { name: t.supplier.approvedTitle })).toBeVisible();
  for (const p of ["", "/application", "/verification"]) expect(await (await s.request.get(`/en/supplier${p}`)).text()).not.toContain("SECRET NOTE");
  await s.goto("/en/supplier/verification");
  await s.getByLabel(t.application.legalName).fill("Delta Hats LLC");
  await s.getByRole("button", { name: t.verification.send }).click();
  await expect(s.getByText(t.verification.pendingTitle)).toBeVisible();
  const legal = async () => (await service.from("supplier_private").select("legal_name").eq("supplier_id", row!.supplier_id).single()).data!.legal_name;
  expect(await legal()).toBe("Delta Caps LLC");
  const { data: change } = await service.from("supplier_change_requests").select("id").eq("supplier_id", row!.supplier_id).single();
  await a.goto(`/en/admin/changes/${change!.id}`);
  await a.getByRole("button", { name: t.admin.approveChange }).click();
  await expect(a.getByText(t.admin.changeDone)).toBeVisible();
  expect(await legal()).toBe("Delta Hats LLC");
});

test("not approved: the supplier reads why, and applies again from the date", async ({ browser, account }) => {
  const [owner, boss] = [await account(), await account({ admin: true })];
  const { application } = await company(owner, "applied");
  const [s, a] = await Promise.all([browser.newPage(), browser.newPage()]);
  await signIn(a, boss, "/en/admin/sign-in");
  await expect(a.getByRole("heading", { level: 1 })).toHaveText("Admin");
  await a.goto(`/en/admin/applications/${application}`);
  await a.getByRole("button", { name: t.admin.reject }).click();
  const dialog = a.getByRole("dialog");
  await dialog.getByRole("button", { name: t.admin.reject }).click();
  await expect(dialog.getByText(t.validation.reasonRequired)).toBeVisible();
  await dialog.getByLabel(t.admin.why).fill("The stitching was loose.");
  await dialog.getByRole("button", { name: t.admin.reject }).click();
  await expect(a.getByText("The stitching was loose.")).toBeVisible();
  await signIn(s, owner, "/en/supplier/sign-in");
  await expect(s.getByText("The stitching was loose.")).toBeVisible();
  await expect(s.getByRole("button", { name: t.supplier.reapply })).toHaveCount(0);
  await service.from("applications").update({ reapply_on: "2026-12-01" }).eq("id", application);
  await s.reload();
  await s.getByRole("button", { name: t.supplier.reapply }).click();
  await expect(s.getByRole("button", { name: t.application.send })).toBeVisible();
});

test("an admin opens interview times, and suspends and restores a supplier", async ({ page, account }) => {
  const [owner, boss] = [await account(), await account({ admin: true })];
  const { supplier } = await company(owner, "approved");
  await signIn(page, boss, "/en/admin/sign-in");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Admin");
  await page.goto("/en/admin/interviews");
  await page.getByLabel(t.admin.slotPlace).fill("+20 100 000 0000");
  await page.getByLabel(t.admin.slotCount).fill("2");
  await page.getByRole("button", { name: t.admin.openButton }).click();
  await expect(page.getByText(t.admin.slotsSaved)).toBeVisible();
  await page.goto(`/en/admin/suppliers/${supplier}`);
  await page.getByRole("button", { name: t.admin.suspend }).click();
  await page.getByRole("dialog").getByLabel(t.admin.why).fill("Complaint from a buyer");
  await page.getByRole("dialog").getByRole("button", { name: t.admin.suspend }).click();
  await expect(page.getByText("Complaint from a buyer")).toBeVisible();
  await page.getByRole("button", { name: t.admin.restore }).click();
  await expect(page.getByRole("button", { name: t.admin.suspend })).toBeVisible();
});

test("uploads need a signed-in owner and come from our own pages", async ({ page, account }) => {
  const send = async (headers = {}) => (await page.request.post("/api/supplier-files", { headers, multipart: { target: "sample", file: { name: "a.jpg", mimeType: "image/jpeg", buffer: await picture() } } })).status();
  expect(await send()).toBe(401);
  await signIn(page, await account());
  await expect(page).toHaveURL("/en");
  expect(await send()).toBe(403);
  expect(await send({ "sec-fetch-site": "cross-site" })).toBe(403);
});
