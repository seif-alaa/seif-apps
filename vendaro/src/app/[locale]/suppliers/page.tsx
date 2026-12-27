import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KindTabs, Results } from "@/components/browse";
import { CardsLoading } from "@/components/catalog";
import { SearchForm } from "@/components/search-form";
import { Shell } from "@/components/shell";
import type { Locale } from "@/i18n/routing";
import { activeGroups, readFilters } from "@/lib/filters";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/suppliers">): Promise<Metadata> {
  const t = await getTranslations("catalog"), f = readFilters(await searchParams);
  return pageMeta((await params).locale as Locale, "/suppliers", t("suppliers"), !f.q && f.page === 1 && !activeGroups(f).length);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/suppliers">) {
  const f = readFilters(await searchParams), t = await getTranslations("catalog");
  return (
    <Shell tab="none">
      <div className="page listing">
        <div className="only-mobile"><SearchForm initial={f.q} path="/suppliers" /></div>
        <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><h1 className="text-h1"><bdi>{f.q ? t("resultsFor", { q: f.q }) : t("suppliers")}</bdi></h1>{!f.q && <p className="is-secondary">{t("suppliersIntro")}</p>}</div>
        {f.q && <KindTabs current="suppliers" q={f.q} />}
        <Suspense fallback={<CardsLoading />}><Results kind="suppliers" f={f} /></Suspense>
      </div>
    </Shell>
  );
}
