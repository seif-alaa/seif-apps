import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { brandName } from "@/lib/brand";
import { routing } from "./routing";

export default getRequestConfig(async ({ requestLocale }) => {
  const requested = await requestLocale;
  const locale = hasLocale(routing.locales, requested) ? requested : routing.defaultLocale;
  const raw = (await import(`../../messages/${locale}.json`)).default;
  // Copy writes [brand]; the name itself lives in brand.json only.
  const messages = JSON.parse(JSON.stringify(raw).replaceAll("[brand]", brandName(locale)));
  // Western digits in both languages (DESIGN.md, section 7).
  return { locale, messages, timeZone: "Africa/Cairo", formats: { dateTime: { date: { day: "2-digit", month: "2-digit", year: "numeric", numberingSystem: "latn" } } } };
});
