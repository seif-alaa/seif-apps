import { createServerClient } from "@supabase/ssr";
import type { NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { pagePolicy } from "./lib/content-policy";
import { sessionCookie, supabaseKey, supabaseUrl } from "./lib/env";

const intlMiddleware = createMiddleware(routing);
/** Every page answer carries a policy with a one-time code. Only scripts with that code run. Next reads it from the request and marks its own. */
function intl(request: NextRequest) {
  const policy = pagePolicy(btoa(crypto.randomUUID()), process.env.NODE_ENV === "development");
  request.headers.set("content-security-policy", policy);
  const response = intlMiddleware(request);
  response.headers.set("Content-Security-Policy", policy);
  return response;
}

// Chooses the language and keeps the session fresh. It is not the permission check: pages and the database are.
export default async function proxy(request: NextRequest) {
  const hasSession = request.cookies.getAll().some((c) => c.name.startsWith("sb-"));
  if (!hasSession) return intl(request);

  const refreshed: { name: string; value: string; options: object }[] = [];
  let extra: Record<string, string> = {};
  const supabase = createServerClient(supabaseUrl(), supabaseKey(), {
    global: { fetch: (input, init) => fetch(input, { ...init, signal: AbortSignal.timeout(10_000) }) },
    cookieOptions: sessionCookie(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const c of list) request.cookies.set(c.name, c.value); // the page sees the new session
        refreshed.push(...list);
        extra = { ...extra, ...headers };
      },
    },
  });
  try {
    await supabase.auth.getClaims();
  } catch (error) {
    console.error("refresh session", error instanceof Error ? error.message : error); // public pages stay up
  }
  const response = intl(request);
  for (const c of refreshed) response.cookies.set(c.name, c.value, c.options);
  for (const [k, v] of Object.entries(extra)) response.headers.set(k, v);
  return response;
}

export const config = { matcher: ["/((?!api|_next|_vercel|icons|.*\\..*).*)"] };
