// Makes an existing, confirmed account an admin. The only way to do it.
// Usage: npm run admin:create -- person@company.com
import { adminClient, findUser, must } from "./lib.mjs";
const email = process.argv[2];
if (!email) {
  console.error("Usage: npm run admin:create -- person@company.com");
  process.exit(1);
}
const { db } = adminClient();
const user = await findUser(db, email);
if (!user?.email_confirmed_at) {
  console.error("No confirmed account uses that email. Sign up on the site and confirm the email first.");
  process.exit(1);
}
must(await db.from("admins").upsert({ user_id: user.id }));
must(await db.from("admin_log").insert({ admin_id: user.id, action: "admin_created", target_type: "user", target_id: user.id, details: { by: "script" } }));
console.log("Done. This account can now sign in at /en/admin/sign-in.");
