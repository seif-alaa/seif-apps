// Copies the database and every stored file, or puts such a copy into an empty project.
//   npm run backup                              the local one
//   npm run backup -- --env .env.backup         another one: the file holds DATABASE_URL, NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY
//   npm run restore -- backups/<name> [--env …] refuses a database that has accounts
// Uses the database tools inside the local Docker container, so "npm run setup" must have run once.
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve, sep } from "node:path";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { parseArgs } from "node:util";
import { createGunzip, createGzip } from "node:zlib";
import { adminClient, must, root } from "./lib.mjs";

const { positionals: [mode, from], values: { env } } = parseArgs({ allowPositionals: true, options: { env: { type: "string" } } });
if (env) process.loadEnvFile(resolve(env)); // read first, so it wins over .env.local
const { url, db } = adminClient();
const local = ["127.0.0.1", "localhost"].includes(new URL(url).hostname);
if (!local && !process.env.DATABASE_URL) throw new Error("Add DATABASE_URL: the direct connection address of the database.");
const target = new URL(local ? "postgresql://postgres:postgres@127.0.0.1:5432/postgres" : process.env.DATABASE_URL);
const container = "supabase_db_marketplace";
// The password goes through the environment, never on the command line.
const tool = (name, args) => ({
  file: "docker", args: ["exec", "-i", "-e", "PGPASSWORD", "-e", "PGSSLMODE", container, name, "-h", target.hostname, "-p", target.port || "5432", "-U", decodeURIComponent(target.username), "-d", target.pathname.slice(1), ...args],
  env: { ...process.env, PGPASSWORD: decodeURIComponent(target.password), PGSSLMODE: local ? "prefer" : "require" },
});
const ask = (sql) => { const t = tool("psql", ["-XAtq", "-v", "ON_ERROR_STOP=1", "-c", sql]); return execFileSync(t.file, t.args, { env: t.env, encoding: "utf8", maxBuffer: 1 << 28 }).trim(); };
/** What the tool says is shown only when it fails: it also warns about things this script already takes care of. */
const finished = (child) => new Promise((done, fail) => {
  let said = "";
  child.stderr.on("data", (d) => { said = (said + d).slice(-4000); });
  child.on("error", fail).on("close", (code) => (code ? fail(new Error(`The database tool stopped with ${code}.\n${said}`)) : done()));
});
const migrations = () => ask("select string_agg(version, ',' order by version) from supabase_migrations.schema_migrations");

/** Rows per table, read from the copy itself, so they cannot differ from what is in it. */
async function countRows(file) {
  const rows = {};
  let table = null;
  for await (const line of createInterface({ input: createReadStream(file).pipe(createGunzip()), crlfDelay: Infinity })) {
    if (table) { if (line === "\\.") table = null; else rows[table]++; continue; }
    const start = line.match(/^COPY ([a-z_]+\.[a-z_]+) \(/);
    if (start) rows[(table = start[1])] = 0;
  }
  return rows;
}
async function hash(file) { const h = createHash("sha256"); await pipeline(createReadStream(file), h); return h.digest("hex"); }
/** Eight at a time. */
async function each(list, run) {
  const rest = list.values();
  await Promise.all(Array.from({ length: 8 }, async () => { for (const x of rest) await run(x); }));
}
const inside = (folder, path) => { const full = resolve(folder, path); if (!full.startsWith(resolve(folder) + sep)) throw new Error(`Strange file name: ${path}`); return full; };

async function backup() {
  const folder = join(root, "backups", new Date().toISOString().slice(0, 19).replace(/:/g, "-")), work = `${folder}.unfinished`;
  mkdirSync(work, { recursive: true, mode: 0o700 });
  const file = join(work, "database.sql.gz");
  // The login tables and our own are two copies in one file: the tool cannot select both at once.
  for (const [i, what] of [["--table=auth.users", "--table=auth.identities"], ["--schema=public", "--schema=app"]].entries()) {
    const t = tool("pg_dump", ["--data-only", "--no-owner", ...what]), child = spawn(t.file, t.args, { env: t.env, stdio: ["ignore", "pipe", "pipe"] });
    await Promise.all([finished(child), pipeline(child.stdout, createGzip(), createWriteStream(file, { flags: i ? "a" : "w", mode: 0o600 }))]);
  }
  const files = JSON.parse(ask("select coalesce(json_agg(json_build_object('bucket', bucket_id, 'path', name, 'type', metadata ->> 'mimetype')), '[]') from storage.objects"));
  const gone = [];
  await each(files, async (f) => {
    const { data, error } = await db.storage.from(f.bucket).download(f.path);
    if (error) { gone.push(f); return; }
    const to = inside(join(work, "files", f.bucket), f.path), body = Buffer.from(await data.arrayBuffer());
    mkdirSync(dirname(to), { recursive: true });
    writeFileSync(to, body, { mode: 0o600 });
    f.sha256 = createHash("sha256").update(body).digest("hex");
  });
  // Someone may delete a file while this runs. Anything still listed but not readable is a real problem.
  if (gone.length) {
    const still = new Set(JSON.parse(ask("select coalesce(json_agg(bucket_id || '/' || name), '[]') from storage.objects")));
    const lost = gone.filter((f) => still.has(`${f.bucket}/${f.path}`));
    if (lost.length) throw new Error(`Could not read ${lost.length} files, for example ${lost[0].bucket}/${lost[0].path}. No backup was made.`);
  }
  const kept = files.filter((f) => f.sha256), rows = await countRows(file);
  writeFileSync(join(work, "manifest.json"), JSON.stringify({ madeAt: new Date().toISOString(), from: new URL(url).hostname, migrations: migrations(), database: await hash(file), rows, files: kept }, null, 1), { mode: 0o600 });
  renameSync(work, folder); // only a finished backup gets its real name
  console.log(`Backup made: ${folder}\n${rows["auth.users"] ?? 0} accounts, ${Object.values(rows).reduce((a, b) => a + b, 0)} rows, ${kept.length} files.\nIt holds private data. Keep it encrypted, away from the server.`);
}

async function restore() {
  const folder = resolve(from ?? ""), file = join(folder, "database.sql.gz");
  if (!from || !existsSync(join(folder, "manifest.json"))) throw new Error("Usage: npm run restore -- backups/<name>");
  const manifest = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8"));
  if ((await hash(file)) !== manifest.database) throw new Error("The database copy is damaged. Use another backup.");
  if (ask("select count(*) from auth.users") !== "0") throw new Error(`The database at ${target.hostname} has accounts. A backup only goes into an empty project.`);
  if (migrations() !== manifest.migrations) throw new Error("The tables are from another version. Check out the code of that time, or run its migrations only.");
  // One step: everything arrives or nothing does. Triggers rest, or they would send news about old events.
  const t = tool("psql", ["-Xq", "-v", "ON_ERROR_STOP=1", "--single-transaction", "-o", "/dev/null", "-f", "-"]);
  const child = spawn(t.file, t.args, { env: t.env, stdio: ["pipe", "ignore", "pipe"] });
  child.stdin.write(`set session_replication_role = replica;
do $$ begin execute (select 'truncate ' || string_agg(format('%I.%I', schemaname, tablename), ', ') || ' cascade' from pg_tables where schemaname in ('public', 'app')); end $$;\n`);
  await Promise.all([finished(child), pipeline(createReadStream(file), createGunzip(), child.stdin)]);
  await each(manifest.files, async (f) => {
    const body = readFileSync(inside(join(folder, "files", f.bucket), f.path));
    if (createHash("sha256").update(body).digest("hex") !== f.sha256) throw new Error(`Damaged file: ${f.bucket}/${f.path}`);
    must(await db.storage.from(f.bucket).upload(f.path, body, { contentType: f.type, upsert: true }));
  });
  // Checked against what the copy says it holds.
  const wrong = Object.entries(manifest.rows).filter(([table, n]) => Number(ask(`select count(*) from ${table}`)) !== n).map(([table]) => table);
  const files = Number(ask("select count(*) from storage.objects"));
  if (wrong.length || files < manifest.files.length) throw new Error(`Not everything arrived: ${wrong.join(", ") || "files"}.`);
  console.log(`Restored and checked: ${manifest.rows["auth.users"] ?? 0} accounts, ${Object.keys(manifest.rows).length} tables, ${manifest.files.length} files.`);
}

try {
  if (mode === "backup") await backup();
  else if (mode === "restore") await restore();
  else throw new Error("Say backup or restore.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}
