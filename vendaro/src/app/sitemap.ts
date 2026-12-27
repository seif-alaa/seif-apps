import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { serviceDb } from "@/lib/supabase";
export const dynamic = "force-dynamic";
const fixed = ["", "/categories", "/requests/new", "/search", "/suppliers", "/sign-up", "/supplier/sign-up"];
/** Only what a visitor may open, without demo entries. The database function applies the same rule as the pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const db = serviceDb(), found: string[] = [], page = 1000; // the most rows the database sends at once
  for (let from = 0; ; from += page) {
    const { data, error } = await db.rpc("sitemap_entries").order("path").range(from, from + page - 1);
    if (error) throw new Error(error.message); // a short list would tell search engines that pages are gone
    found.push(...data.map((r) => r.path));
    if (data.length < page) break;
  }
  return [...fixed, ...found].flatMap((path) => routing.locales.map((locale) => ({
    url: `${siteUrl()}/${locale}${path}`,
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${siteUrl()}/${l}${path}`])) },
  })));
}
