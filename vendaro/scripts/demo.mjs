// Adds or removes labelled demo accounts. Local database only.
import sharp from "sharp";
import { adminClient, must } from "./lib.mjs";
const { url, db } = adminClient();
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname)) {
  console.error("Demo accounts share a known password, so they are only allowed on a local database.");
  process.exit(1);
}
const password = "demo-password-1";

async function remove() {
  const { users } = must(await db.auth.admin.listUsers({ page: 1, perPage: 1000 }));
  const demo = users.filter((u) => u.app_metadata?.demo === true);
  for (const { id } of must(await db.from("suppliers").select("id").eq("is_demo", true))) {
    for (const bucket of ["supplier-photos", "supplier-documents"]) {
      const files = must(await db.storage.from(bucket).list(id));
      if (files.length) must(await db.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`)));
    }
  }
  must(await db.from("suppliers").delete().eq("is_demo", true));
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
  await make("buyer@demo.test", "Demo buyer", "en");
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
  console.log(`Added. Password for all of them: ${password}
  buyer@demo.test      buyer
  supplier@demo.test   supplier owner, application not started
  applicant@demo.test  supplier owner, application sent
  staff@demo.test      buyer and supplier staff
  admin@demo.test      admin`);
}

if (process.argv[2] === "add") await add();
else if (process.argv[2] === "remove") console.log(`Removed ${await remove()} demo accounts.`);
else process.exit(1);
