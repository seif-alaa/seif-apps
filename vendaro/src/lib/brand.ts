import brand from "@brand/brand.json";
import type { Locale } from "@/i18n/routing";

export { brand };
export const brandName = (locale: Locale) => (locale === "ar" ? brand.nameAr : brand.name);
export const brandTagline = (locale: Locale) => (locale === "ar" ? brand.taglineAr : brand.tagline);
export const brandBadge = (locale: Locale | string) => (locale === "ar" ? brand.badgeAr : brand.badge);
