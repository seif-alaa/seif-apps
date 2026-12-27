import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { KindTabs, Results } from "@/components/browse";
import { CardsLoading } from "@/components/catalog";
import { SearchForm } from "@/components/search-form";
import { Shell } from "@/components/shell";
import type { Locale } from "@/i18n/routing";
import { getCategories } from "@/lib/catalog";
import { activeGroups, readFilters } from "@/lib/filters";
import { pageMeta } from "@/lib/page-meta";

const title = async (f: ReturnType<typeof readFilters>, locale: string) => {
  const [t, categories] = await Promise.all([getTranslations("catalog"), f.category ? getCategories(locale) : []]);
  return f.q ? t("resultsFor", { q: f.q }) : categories.find((c) => c.slug === f.category)?.name ?? t("allProducts");
};
export async function generateMetadata({ params, searchParams }: PageProps<"/[locale]/search">): Promise<Metadata> {
  const locale = (await params).locale as Locale, query = await searchParams, f = readFilters(query);
  // Only a category, or everything, is worth a place in a search engine.
  const plain = !f.q && f.page === 1 && f.sort === "best" && !activeGroups(f).some((g) => g !== "category") && (!f.category || (await getCategories(locale)).some((c) => c.slug === f.category));
  return pageMeta(locale, f.category ? `/search?category=${f.category}` : "/search", await title(f, locale), plain);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/search">) {
  const f = readFilters(await searchParams), { locale } = await params;
  return (
    <Shell tab="none">
      <div className="page listing">
        <div className="only-mobile"><SearchForm initial={f.q} /></div>
        <h1 className="text-h1"><bdi>{await title(f, locale)}</bdi></h1>
        <KindTabs current="products" q={f.q} />
        <Suspense fallback={<CardsLoading />}><Results kind="products" f={f} /></Suspense>
      </div>
    </Shell>
  );
}
