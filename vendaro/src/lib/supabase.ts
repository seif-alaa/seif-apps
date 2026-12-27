import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { sessionCookie, supabaseKey, supabaseUrl } from "./env";

// A stuck call becomes an error the page can show, instead of a button that never stops loading.
const limited: typeof fetch = (input, init) => fetch(input, { ...init, signal: init?.signal ? AbortSignal.any([init.signal, AbortSignal.timeout(15_000)]) : AbortSignal.timeout(15_000) });

/** Acts as the signed-in person. Every query goes through row-level security. */
export async function db() {
  const store = await cookies();
  return createServerClient<Database>(supabaseUrl(), supabaseKey(), {
    global: { fetch: limited },
    cookieOptions: sessionCookie(),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages cannot write cookies. proxy.ts refreshes the session before they run.
        }
      },
    },
  });
}

/** Bypasses every rule. Only for the few server jobs with no user, such as rate limits. */
export function serviceDb() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("Missing SUPABASE_SECRET_KEY.");
  return createClient<Database>(supabaseUrl(), key, { global: { fetch: limited }, auth: { persistSession: false, autoRefreshToken: false } });
}
