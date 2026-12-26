"use client";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Link, usePathname } from "@/i18n/navigation";

type Props = { className?: string; inherit?: boolean };
function Inner({ query, className = "btn btn--quiet", inherit }: Props & { query?: string }) {
  const t = useTranslations("common");
  const other = useLocale() === "ar" ? "en" : "ar";
  return (
    <Link href={`${usePathname()}${query ? `?${query}` : ""}`} locale={other} lang={other} className={className} style={inherit ? { color: "inherit" } : undefined}>
      {t("switchTo")}
    </Link>
  );
}
function WithQuery(props: Props) {
  return <Inner {...props} query={useSearchParams().toString()} />;
}
/** Same page, other language. */
export function LanguageSwitch(props: Props) {
  return <Suspense fallback={<Inner {...props} />}><WithQuery {...props} /></Suspense>;
}
