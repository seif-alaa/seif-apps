import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { root } from "./lib.mjs";
const out = execFileSync(join(root, "node_modules/.bin/supabase"), ["gen", "types", "typescript", "--local", "--schema", "public"], {
  cwd: root, encoding: "utf8", shell: process.platform === "win32", stdio: ["ignore", "pipe", "inherit"],
});
writeFileSync(join(root, "src/lib/database.types.ts"), out);
