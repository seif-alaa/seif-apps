import Form from "next/form";
import { useLocale, useTranslations } from "next-intl";
import { SearchIcon } from "./icons";

/** A plain search form: the words go into the address. */
export function SearchForm({ large = false, initial = "", path = "/search", label, keep = {} }: { large?: boolean; initial?: string; path?: string; label?: string; keep?: Record<string, string> }) {
  const locale = useLocale(), t = useTranslations("catalog"), c = useTranslations("common");
  const text = label ?? t("placeholder");
  return (
    <Form key={initial} action={`/${locale}${path}`} role="search" className={large ? "search search--lg" : "search"}>
      <SearchIcon />
      <input type="search" name="q" defaultValue={initial} placeholder={text} aria-label={text} maxLength={100} dir="auto" autoComplete="off" enterKeyHint="search" />
      {Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {large && <button className="btn btn--primary">{c("search")}</button>}
    </Form>
  );
}
