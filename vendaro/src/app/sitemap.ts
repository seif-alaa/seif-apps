import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/env";
export const dynamic = "force-dynamic";
const paths = ["", "/sign-up", "/supplier/sign-up"];
export default function sitemap(): MetadataRoute.Sitemap {
  return paths.flatMap((path) => routing.locales.map((locale) => ({
    url: `${siteUrl()}/${locale}${path}`,
    alternates: { languages: Object.fromEntries(routing.locales.map((l) => [l, `${siteUrl()}/${l}${path}`])) },
  })));
}
