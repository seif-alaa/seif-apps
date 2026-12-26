import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { serviceDb } from "./supabase";

/** False when this address or this visitor has tried too often. Stores hashes, not emails or IPs. */
export async function withinLimit(action: string, email: string, perEmail = 8, perVisitor = 40, seconds = 900) {
  const list = await headers();
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const hash = (v: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(v).digest("hex").slice(0, 32);
  const service = serviceDb();
  const results = await Promise.all([[`e:${email.trim().toLowerCase()}`, perEmail], [`ip:${ip}`, perVisitor]].map(([key, max]) =>
    service.rpc("hit_rate_limit", { p_key: `${action}:${hash(String(key))}`, p_max: Number(max), p_window_seconds: seconds })));
  for (const r of results) if (r.error) throw r.error;
  return results.every((r) => r.data === true);
}
