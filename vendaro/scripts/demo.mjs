// Adds or removes labelled demo accounts. Local database only.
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
  const { id } = must(await db.from("suppliers").insert({ is_demo: true }).select("id").single());
  must(await db.from("supplier_texts").insert([
    { supplier_id: id, locale: "en", display_name: "Demo Cap Workshop" },
    { supplier_id: id, locale: "ar", display_name: "ورشة كابات (تجربة)" },
  ]));
  must(await db.from("supplier_private").insert({ supplier_id: id }));
  must(await db.from("supplier_state").insert({ supplier_id: id }));
  must(await db.from("supplier_verifications").insert({ supplier_id: id }));
  must(await db.from("supplier_members").insert([
    { supplier_id: id, user_id: owner, role: "owner" }, { supplier_id: id, user_id: staff, role: "staff" },
  ]));
  console.log(`Added. Password for all of them: ${password}
  buyer@demo.test      buyer
  supplier@demo.test   buyer and supplier owner
  staff@demo.test      buyer and supplier staff
  admin@demo.test      admin`);
}

if (process.argv[2] === "add") await add();
else if (process.argv[2] === "remove") console.log(`Removed ${await remove()} demo accounts.`);
else process.exit(1);
