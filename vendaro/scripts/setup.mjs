// Starts the local database, login, storage and test inbox, then writes .env.local.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { join } from "node:path";
import { root } from "./lib.mjs";

const bin = join(root, "node_modules/.bin/supabase");
const shell = process.platform === "win32";

if (spawnSync("docker", ["info"], { stdio: "ignore", shell }).status !== 0) {
  console.error("Docker is not running. Start Docker Desktop, then run this again.");
  process.exit(1);
}
execFileSync(process.execPath, [join(root, "scripts/build-brand.mjs")], { stdio: "inherit" });
// Only the services this app uses. Output is hidden because it contains keys.
const startAll = () => spawnSync(bin, ["start", "-x", "studio,logflare,vector,edge-runtime,supavisor,postgres-meta,imgproxy"], {
  cwd: root, shell, encoding: "utf8", stdio: ["ignore", "ignore", "pipe"],
});
const mailPort = 54325;
const open = (port) => new Promise((done) => { const s = connect(port, "127.0.0.1", () => { s.destroy(); done(true); }).on("error", () => done(false)); });
let start = startAll();
if (start.status === 0 && !(await open(mailPort))) {
  // Already running with settings from an earlier version, without a door for the app's own emails. The data stays.
  spawnSync(bin, ["stop"], { cwd: root, shell, stdio: "ignore" });
  start = startAll();
}
if (start.status !== 0) {
  console.error(start.stderr);
  process.exit(1);
}
// A database from an earlier version keeps its data and gets the new tables.
const upgrade = spawnSync(bin, ["migration", "up", "--local"], { cwd: root, shell, encoding: "utf8", stdio: ["ignore", "ignore", "pipe"] });
if (upgrade.status !== 0) {
  console.error(upgrade.stderr);
  process.exit(1);
}
const status = execFileSync(bin, ["status", "-o", "env"], { cwd: root, shell, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const get = (name) => status.match(new RegExp(`^${name}="?([^"\\n]+)`, "m"))?.[1] ?? "";
const values = {
  SITE_URL: "http://localhost:3000",
  NEXT_PUBLIC_SUPABASE_URL: get("API_URL"),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: get("PUBLISHABLE_KEY"),
  SUPABASE_SECRET_KEY: get("SECRET_KEY"),
  SMTP_URL: `smtp://127.0.0.1:${mailPort}`,
  EMAIL_FROM: "hello@marketplace.test",
  PAYMENT_PROVIDER: "test",
};
if (Object.values(values).some((v) => !v)) throw new Error("Could not read the local keys from Supabase.");

const file = join(root, ".env.local");
let text = existsSync(file) ? readFileSync(file, "utf8") : "";
for (const [key, value] of Object.entries(values)) {
  const line = `${key}=${value}`;
  text = new RegExp(`^${key}=.*$`, "m").test(text) ? text.replace(new RegExp(`^${key}=.*$`, "m"), () => line) : `${text}${line}\n`;
}
writeFileSync(file, text, { mode: 0o600 });
console.log("Ready. Keys are in .env.local.\nTest inbox for emails: http://127.0.0.1:54324\nNext: npm run dev");
