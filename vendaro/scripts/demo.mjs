// Adds or removes labelled demo accounts. Local database only.
import sharp from "sharp";
import { randomUUID } from "node:crypto";
import { catalog } from "./demo-catalog.mjs";
import { adminClient, must } from "./lib.mjs";
const { url, db } = adminClient();
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  console.error("Demo accounts share a known password, so they are only allowed on a local database.");
  process.exit(1);
}
const password = "demo-password-1";

const shapes = {
  caps: '<path d="M250 330c0-90 65-150 150-150s150 60 150 150z"/><path d="M540 318c70 0 110 22 110 40H250v-28z" opacity=".75"/>',
  hoodies: '<path d="M320 160c20-40 140-40 160 0l110 60-30 130-50-20v190H290V330l-50 20-30-130z"/><path d="M340 170c20 50 100 50 120 0-20-26-100-26-120 0z" opacity=".5" fill="white"/><path d="M330 390h140v70H330z" opacity=".3" fill="white"/>',
  "t-shirts": '<path d="M320 160c30 30 130 30 160 0l120 60-40 90-50-20v230H290V290l-50 20-40-90z"/>',
  factory: '<path d="M160 470V270l120 70v-70l120 70v-70l120 70V180h100v290z"/><path d="M220 390h60v40h-60zm120 0h60v40h-60zm120 0h60v40h-60z" fill="white" opacity=".6"/>',
};
/** A plain drawing. Demo entries never use photos that could pass for a real supplier's. */
const drawing = (shape, colour) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><path fill="#f0f1f6" d="M0 0h800v600H0z"/><g fill="${colour}">${shapes[shape]}</g></svg>`)).webp().toBuffer();

async function remove() {
  const { users } = must(await db.auth.admin.listUsers({ page: 1, perPage: 1000 }));
  const demo = users.filter((u) => u.app_metadata?.demo === true), people = demo.map((u) => u.id), companies = must(await db.from("suppliers").select("id").eq("is_demo", true)).map((s) => s.id);
  // Conversations keep people and suppliers from being deleted, so they go first, with their files.
  const requests = must(await db.from("sourcing_requests").select("id").in("buyer_id", people)).map((r) => r.id);
  for (const [bucket, folders] of [["message-files", people], ["request-files", requests]]) for (const folder of folders) {
    const files = must(await db.storage.from(bucket).list(folder));
    if (files.length) must(await db.storage.from(bucket).remove(files.map((f) => `${folder}/${f.name}`)));
  }
  // The database refuses to delete a conversation that still has messages.
  for (const [column, ids] of [["buyer_id", people], ["supplier_id", companies]]) {
    const talks = must(await db.from("conversations").select("id").in(column, ids)).map((c) => c.id);
    must(await db.from("messages").delete().in("conversation_id", talks));
    must(await db.from("conversations").delete().in("id", talks));
  }
  for (const { id } of must(await db.from("suppliers").select("id").eq("is_demo", true))) {
    for (const bucket of ["supplier-photos", "supplier-documents", "product-photos"]) {
      const files = must(await db.storage.from(bucket).list(id));
      if (files.length) must(await db.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`)));
    }
  }
  must(await db.from("suppliers").delete().eq("is_demo", true));
  must(await db.from("plan_settings").update({ price: null, free_days: 0, instructions: {}, is_example: false }).eq("is_example", true)); // never values an admin saved
  for (const u of demo) must(await db.auth.admin.deleteUser(u.id));
  return demo.length;
}

async function add() {
  await remove();
  const make = async (email, display_name, locale) => {
    const { user } = must(await db.auth.admin.createUser({
      email, password, email_confirm: true,
      user_metadata: { display_name, locale, accepted_terms: true }, app_metadata: { demo: true },
    }));
    return user.id;
  };
  const buyer = await make("buyer@demo.test", "Demo buyer", "en");
  const owner = await make("supplier@demo.test", "Demo supplier owner", "ar");
  const staff = await make("staff@demo.test", "Demo supplier staff", "en");
  const admin = await make("admin@demo.test", "Demo admin", "en");
  must(await db.from("admins").insert({ user_id: admin }));
  const company = async (en, ar, members, fields = {}) => {
    const { id } = must(await db.from("suppliers").insert({ is_demo: true, ...fields }).select("id").single());
    must(await db.from("supplier_texts").insert([{ supplier_id: id, locale: "en", display_name: en }, { supplier_id: id, locale: "ar", display_name: ar }]));
    for (const table of ["supplier_private", "supplier_state", "supplier_verifications"]) must(await db.from(table).insert({ supplier_id: id }));
    must(await db.from("supplier_members").insert(members.map(([user_id, role]) => ({ supplier_id: id, user_id, role }))));
    return id;
  };
  must(await db.from("applications").insert({ supplier_id: await company("Demo Cap Workshop", "ورشة كابات (تجربة)", [[owner, "owner"], [staff, "staff"]]) }));

  // A finished application, waiting for an admin.
  const applicant = await make("applicant@demo.test", "Demo applicant", "en");
  const cairo = must(await db.from("cities").select("id").eq("slug", "cairo").single()).id;
  const category = must(await db.from("categories").select("id").eq("slug", "caps").single()).id;
  const id = await company("Demo Knit Factory", "مصنع تريكو (تجربة)", [[applicant, "owner"]], { track: "own_factory", country_code: "EG", city_id: cairo });
  must(await db.from("supplier_private").update({ legal_name: "Demo Knit LLC", factory_address: "Demo street 1, Cairo", contact_name: "Demo Person", contact_email: "applicant@demo.test", contact_phone: "+20 100 000 0000" }).eq("supplier_id", id));
  must(await db.from("supplier_categories").insert({ supplier_id: id, category_id: category }));
  const application = must(await db.from("applications").insert({
    supplier_id: id, status: "applied", submitted_at: new Date().toISOString(), moq_min: 100, moq_max: 500, lead_time_min_days: 14, lead_time_max_days: 30,
    machines: "8 knitting machines, 12 sewing machines", monthly_capacity: 9000,
  }).select("id").single());
  must(await db.from("application_events").insert({ application_id: application.id, kind: "submitted" }));
  const picture = (background) => sharp({ create: { width: 800, height: 600, channels: 3, background } }).webp().toBuffer();
  for (const [table, bucket, kind, colour] of [["supplier_photos", "supplier-photos", "sample", "#b4bacb"], ["supplier_photos", "supplier-photos", "factory", "#767d92"], ["supplier_documents", "supplier-documents", "tax_card", "#d9dce6"]]) {
    const storage_path = `${id}/${kind}.webp`;
    must(await db.storage.from(bucket).upload(storage_path, await picture(colour), { contentType: "image/webp" }));
    must(await db.from(table).insert({ supplier_id: id, kind, storage_path, ...(table === "supplier_documents" ? { status: "current" } : {}) }));
  }
  // Public suppliers with products, so there is something to search. All of them carry the demo label.
  const seller = await make("seller@demo.test", "Demo seller", "en"), day = (n) => new Date(Date.now() + n * 86_400_000).toISOString();
  const categories = Object.fromEntries(must(await db.from("categories").select("slug, id")).map((c) => [c.slug, c.id])), cities = Object.fromEntries(must(await db.from("cities").select("slug, id")).map((c) => [c.slug, c.id]));
  let made = 0, first;
  for (const [i, s] of catalog.entries()) {
    const supplier = await company(s.en, s.ar, i ? [] : [[seller, "owner"]], { track: s.track, country_code: "EG", city_id: cities[s.city] });
    for (const [locale, about] of Object.entries(s.about)) must(await db.from("supplier_texts").update({ about }).eq("supplier_id", supplier).eq("locale", locale));
    must(await db.from("supplier_categories").insert([...new Set(s.products.map((p) => p.category))].map((c) => ({ supplier_id: supplier, category_id: categories[c] }))));
    must(await db.from("applications").insert({ supplier_id: supplier, status: "approved", submitted_at: day(-40), decided_at: day(-20) }));
    must(await db.from("supplier_verifications").update({ interview_passed_on: day(-33).slice(0, 10), quality_passed_on: day(-21).slice(0, 10), last_checked_on: day(-21).slice(0, 10) }).eq("supplier_id", supplier));
    must(await db.from("supplier_state").update({ approved_at: day(-20) }).eq("supplier_id", supplier));
    must(await db.from("supplier_subscriptions").upsert({ supplier_id: supplier, status: "trial", current_period_end: day(365) }));
    // One of them says it has paid, so an admin has something to check.
    if (i === 1) must(await db.from("subscription_payments").insert({ supplier_id: supplier, amount: 500, currency_code: "EGP", status: "claimed", reference: "DEMO-1001" }));
    const shown = `${supplier}/${randomUUID()}.webp`;
    must(await db.storage.from("supplier-photos").upload(shown, await drawing("factory", "#b4bacb"), { contentType: "image/webp" }));
    must(await db.from("supplier_photos").insert({ supplier_id: supplier, kind: "profile", storage_path: shown, on_profile: true }));
    for (const p of s.products) {
      const status = p.status ?? "live", live = status !== "draft";
      const { id: product } = must(await db.from("products").insert({
        supplier_id: supplier, category_id: categories[p.category], moq: p.moq, moq_unit: "piece", price_min: p.price?.[0] ?? null, price_max: p.price?.[1] ?? null, currency_code: p.price ? p.currency ?? "EGP" : null,
        lead_time_min_days: p.lead?.[0] ?? null, lead_time_max_days: p.lead?.[1] ?? null, delivery_min_days: p.lead ? 2 : null, delivery_max_days: p.lead ? 5 : null, sample_available: p.samples ?? true, status: "draft", review: live ? "approved" : p.review ?? "none", submitted_at: p.review ? day(-1) : null, published_at: live ? day(-19 + made++ / 10) : null,
      }).select("id").single());
      must(await db.from("product_texts").insert(["en", "ar"].filter((l) => p[l]).map((l) => ({ product_id: product, locale: l, name: p[l][0], description: p[l][1] }))));
      if (live) must(await db.from("products").update({ status }).eq("id", product)); // the database wants a name first
      if (!i && live) first ??= { supplier, product };
      if (p.options) must(await db.from("product_customisations").insert(p.options.map((option_code) => ({ product_id: product, option_code }))));
      for (const [position, colour] of (p.colours ?? []).entries()) {
        const storage_path = `${supplier}/${randomUUID()}.webp`;
        must(await db.storage.from("product-photos").upload(storage_path, await drawing(p.category, colour), { contentType: "image/webp" }));
        must(await db.from("product_photos").insert({ product_id: product, storage_path, position }));
      }
    }
  }
  // Two conversations and two requests of the demo buyer. One waits for the demo seller's answer.
  const talk = async (supplier, lines) => {
    const { id: conversation_id } = must(await db.from("conversations").insert({ supplier_id: supplier, buyer_id: buyer }).select("id").single());
    for (const [sender_side, body, hours, product_id] of lines) must(await db.from("messages").insert({ conversation_id, sender_side, sender_id: sender_side === "buyer" ? buyer : seller, body, product_id: product_id ?? null, created_at: day(-hours / 24) }));
  };
  await talk(first.supplier, [["buyer", "Hello, we need 500 pieces with our logo embroidered on the front. Is that possible before the end of next month?", 30, first.product], ["supplier", "Yes. Send us the logo as a PDF and the colours you want.", 27], ["buyer", "أرسل الشعار غدًا. هل يمكن عمل عينة أولًا؟", 3]]);
  const ask = async (fields) => must(await db.from("sourcing_requests").insert({ buyer_id: buyer, unit: "piece", ...fields }).select("id").single()).id;
  await ask({ product: "Heavy cotton aprons", details: "Two pockets, one colour print.", quantity: 200, budget: 40000, currency_code: "EGP", needed_by: day(45).slice(0, 10) });
  const second = await ask({ product: "Caps with a woven label", category_id: categories.caps, quantity: 800, needed_by: day(60).slice(0, 10) });
  must(await db.from("sourcing_request_matches").insert({ request_id: second, supplier_id: first.supplier, matched_by: admin }));
  must(await db.from("sourcing_requests").update({ status: "matched" }).eq("id", second));
  // An example offer, unless an admin has set one. It is marked as an example, and demo:remove clears it.
  must(await db.from("plan_settings").update({ price: 500, currency_code: "EGP", free_days: 90, is_example: true, instructions: {
    en: "Example only. Send the amount by bank transfer to:\nBank: Demo Bank\nAccount: 0000-DEMO", ar: "مثال فقط. حوّل المبلغ إلى:\nالبنك: بنك تجريبي\nالحساب: 0000-DEMO" } }).is("price", null));
  console.log(`Added. Password for all of them: ${password}
  buyer@demo.test      buyer
  supplier@demo.test   supplier owner, application not started
  applicant@demo.test  supplier owner, application sent
  seller@demo.test     supplier owner, approved, with products, a message, a request and a free period
  staff@demo.test      buyer and supplier staff
  admin@demo.test      admin`);
}

if (process.argv[2] === "add") await add();
else if (process.argv[2] === "remove") console.log(`Removed ${await remove()} demo accounts.`);
else process.exit(1);
