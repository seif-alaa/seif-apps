import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
import { serviceDb } from "@/lib/supabase";
export const dynamic = "force-dynamic";
const fixed = ["", "/categories", "/requests/new", "/search", "/suppliers", "/sign-up", "/supplier/sign-up"];
/** Only what a visitor may open, without demo entries. The database function applies the same rule as the pages. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { data, error } = await serviceDb().rpc("sitemap_entries");
  if (error) console.error("sitemap", error.message);
  return [...fixed, ...(data ?? []).map((r) => r.path)].flatMap((path) => routing.locales.map((locale) => ({
    url: `${siteUrl()}/${locale}${path}`,
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${siteUrl()}/${l}${path}`])) },
  })));
}
