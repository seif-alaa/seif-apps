import type { Json } from "./database.types";
type Text = { locale: string; display_name: string | null };
/** The name in this language, or in the other one when it is missing. */
export function pickName(texts: Text[], locale: string) {
  const found = texts.find((x) => x.locale === locale && x.display_name) ?? texts.find((x) => x.display_name);
  return found ? { text: found.display_name!, lang: found.locale } : null;
}
/** Cities, categories and units hold {"en": "...", "ar": "..."}. */
export const label = (names: Json | undefined, locale: string) => String((names as Record<string, string> | null)?.[locale] ?? "");
export const isId = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
