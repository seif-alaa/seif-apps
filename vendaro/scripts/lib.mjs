import { existsSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

export const root = join(import.meta.dirname, "..");

export function adminClient() {
  const file = join(root, ".env.local");
  if (existsSync(file)) process.loadEnvFile(file);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error('Missing keys. Run "npm run setup" first.');
  return { url, db: createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } }) };
}

/** Throws on a Supabase error, returns the data. */
export function must({ data, error }) {
  if (error) throw error;
  return data;
}

export async function findUser(db, email) {
  for (let page = 1; ; page++) {
    const { users } = must(await db.auth.admin.listUsers({ page, perPage: 200 }));
    const hit = users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
    if (hit || users.length < 200) return hit;
  }
}
