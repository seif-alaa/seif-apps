import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { after } from "next/server";
import { serviceDb } from "./supabase";

/** Runs after the page is sent, for real visits only, at most once per visitor in the given time. Nothing about the visitor is kept, only a hash that expires. */
async function count(key: string, seconds: number, save: (db: ReturnType<typeof serviceDb>) => PromiseLike<{ error: { message: string } | null }>) {
  const list = await headers();
  if (list.has("next-router-prefetch") || list.get("sec-purpose")?.includes("prefetch") || !list.get("user-agent") || /bot|crawl|spider|slurp|preview/i.test(list.get("user-agent")!)) return;
  const ip = list.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const hash = (v: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(v).digest("hex").slice(0, 32);
  after(async () => {
    try {
      const db = serviceDb();
      const first = async (k: string, max: number, window: number) => (await db.rpc("hit_rate_limit", { p_key: `count:${hash(k)}`, p_max: max, p_window_seconds: window })).data === true;
      if (!(await first(`all:${ip}`, 200, 3600)) || !(await first(`${key}:${ip}`, 1, seconds))) return;
      const { error } = await save(db);
      if (error) throw new Error(error.message);
    } catch (error) {
      console.error("count", error instanceof Error ? error.message : error);
    }
  });
}
export const countView = (product: string) => count(`view:${product}`, 86_400, (db) => db.rpc("count_product_view", { p_product: product }));
/** Only the words and the number of results. Skips anything that looks like an email or a phone number. */
export async function countSearch(text: string, locale: string, results: number) {
  const query = text.toLowerCase().replace(/\s+/g, " ").trim();
  if (!query || /@|\d[\d\s-]{6,}/.test(query)) return;
  await count(`search:${query}`, 900, (db) => db.from("search_events").insert({ query, locale, results }));
}
