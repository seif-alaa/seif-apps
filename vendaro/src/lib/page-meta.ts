import type { Metadata } from "next";
import type { Locale } from "@/i18n/routing";
import { siteUrl } from "./env";

/** Title, canonical and Arabic/English alternates. Private pages pass index: false. */
export function pageMeta(locale: Locale, path: string, title?: string, index = true): Metadata {
  return {
    ...(title ? { title } : {}),
    ...(index
      ? { alternates: { canonical: `${siteUrl()}/${locale}${path}`, languages: { en: `${siteUrl()}/en${path}`, ar: `${siteUrl()}/ar${path}`, "x-default": `${siteUrl()}/en${path}` } } }
      : { robots: { index: false, follow: false } }),
  };
}
