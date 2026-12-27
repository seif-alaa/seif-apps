import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { CardGrid, CardsLoading, CategoryTiles, ProductCard } from "@/components/catalog";
import { ChevronIcon, HeartIcon, MessageIcon, ProductIcon } from "@/components/icons";
import { SearchForm } from "@/components/search-form";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { brandTagline } from "@/lib/brand";
import { getCounts, listConversations } from "@/lib/conversations";
import { getCategories, savedIds, searchProducts } from "@/lib/catalog";
import { pageMeta } from "@/lib/page-meta";
import { getSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  return pageMeta((await params).locale as Locale, "");
}

/** Only what is really there: no saved things, no strip. */
async function Resume({ locale }: { locale: string }) {
  const t = await getTranslations("home"), supabase = await db(), head = { count: "exact", head: true } as const;
  const [counts, talks, suppliers, products] = await Promise.all([getCounts(), listConversations("buyer", locale, 0, 1).catch(() => null), supabase.from("saved_suppliers").select("supplier_id", head), supabase.from("saved_products").select("product_id", head)]);
  const last = talks?.items[0];
  const rows = ([["newReplies", counts.buyer, "/messages", MessageIcon], ["savedSuppliers", suppliers.count, "/saved", HeartIcon], ["savedProducts", products.count, "/saved?view=products", ProductIcon]] as const).filter(([, n]) => n);
  const again = last && !counts.buyer;
  if (!rows.length && !again) return null;
  return (
    <section className="section" style={{ paddingBlockEnd: 0 }}><div className="page">
      <div className="section-head"><h2 className="text-h2">{t("yourSourcing")}</h2></div>
      <div className="resume" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(240px, 1fr))` }}>
        {again && <Link href={`/messages/${last.id}`}><MessageIcon size="lg" /><b className="text-label">{t("messageAgain")}</b><span /><span /><span className="text-body-sm is-secondary"><bdi lang={last.nameLocale}>{last.name}</bdi></span></Link>}
        {rows.map(([key, n, href, Icon]) => <Link key={key} href={href}><Icon size="lg" /><b className="text-label">{t(key)}</b><span className="num">{n}</span></Link>)}</div>
    </div></section>
  );
}
async function NewListings({ locale }: { locale: string }) {
  const [t, c, found] = await Promise.all([getTranslations("home"), getTranslations("common"), searchProducts(locale, {}, { limit: 4 }).catch(() => null)]);
  if (!found?.items.length) return null;
  const saved = await savedIds("product", found.items.map((p) => p.id));
  return (
    <section className="section"><div className="page">
      <div className="section-head"><h2 className="text-h2">{t("newListings")}</h2><Link className="btn btn--quiet" href="/search">{c("seeAll")}<ChevronIcon /></Link></div>
      <CardGrid cols={4}>{found.items.map((p) => <ProductCard key={p.id} p={p} saved={saved.has(p.id)} />)}</CardGrid>
    </div></section>
  );
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  const [t, session, categories] = await Promise.all([getTranslations("home"), getSession().catch(() => null), getCategories(locale).catch(() => [])]);
  const leaves = categories.filter((c) => c.leaf);
  return (
    <Shell inverse search={false} tab="home">
      <section className="hero on-inverse">
        <div className="page">
          <h1 className="text-display">{brandTagline(locale)}</h1>
          <p className="text-body-lg">{t("body")}</p>
          <SearchForm large label={t("placeholder")} />
          {leaves.length > 0 && <div className="row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><span className="text-body-sm">{t("try")}</span>{leaves.slice(0, 3).map((c) => <Link key={c.slug} className="chip" href={{ pathname: "/search", query: { q: c.name } }}>{c.name}</Link>)}</div>}
        </div>
      </section>
      {session && <Suspense><Resume locale={locale} /></Suspense>}
      {leaves.length > 0 && (
        <section className="section" style={{ paddingBlockEnd: 0 }}><div className="page">
          <div className="section-head"><h2 className="text-h2">{t("categories")}</h2><Link className="btn btn--quiet" href="/categories">{t("allCategories")}<ChevronIcon /></Link></div>
          <CategoryTiles items={leaves.slice(0, 8)} />
        </div></section>
      )}
      <Suspense fallback={<div className="page section"><CardsLoading count={4} cols={4} /></div>}><NewListings locale={locale} /></Suspense>
      <section className="section section--subtle" id="how">
        <div className="page">
          <div className="section-head"><h2 className="text-h2">{t("howTitle")}</h2></div>
          <ol className="how">
            <li><h3 className="text-h3">{t("step1")}</h3><p className="is-secondary">{t("step1Body")}</p></li>
            <li><h3 className="text-h3">{t("step2")}</h3><p className="is-secondary">{t("step2Body")}</p></li>
            <li><h3 className="text-h3">{t("step3")}</h3><p className="is-secondary">{t("step3Body")}</p></li>
          </ol>
        </div>
      </section>
    </Shell>
  );
}
