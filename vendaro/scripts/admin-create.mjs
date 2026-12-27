// Makes an existing, confirmed account an admin, or takes it back. The only way to do it.
// Usage: npm run admin:create -- person@company.com   or   npm run admin:remove -- person@company.com
import { adminClient, findUser, must } from "./lib.mjs";
const remove = process.argv[2] === "--remove", email = process.argv[remove ? 3 : 2];
if (!email) {
  console.error(`Usage: npm run admin:${remove ? "remove" : "create"} -- person@company.com`);
  process.exit(1);
}
const { db } = adminClient();
const user = await findUser(db, email);
if (!user?.email_confirmed_at) {
  console.error("No confirmed account uses that email. Sign up on the site and confirm the email first.");
  process.exit(1);
}
if (remove) {
  const gone = must(await db.from("admins").delete().eq("user_id", user.id).select("user_id"));
  if (gone.length) must(await db.from("admin_log").insert({ action: "admin_removed", target_type: "user", target_id: user.id, details: { by: "script" } }));
  console.log(gone.length ? "Done. This account is no longer an admin." : "This account was not an admin.");
  process.exit(0);
}
must(await db.from("admins").upsert({ user_id: user.id }));
must(await db.from("admin_log").insert({ admin_id: user.id, action: "admin_created", target_type: "user", target_id: user.id, details: { by: "script" } }));
console.log("Done. This account can now sign in at /en/admin/sign-in.");
