import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CardGrid, Categories, ChecksList, Gallery, Made, Place, ProductCard, SupplierSpecs } from "@/components/catalog";
import { ProductIcon, ShieldIcon } from "@/components/icons";
import { Pager } from "@/components/list";
import { SaveButton } from "@/components/save-button";
import { Shell } from "@/components/shell";
import { DateText, Empty, Tag } from "@/components/ui";
import { VerifiedBadge } from "@/components/verified-badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { brandBadge } from "@/lib/brand";
import { getSupplier, savedIds, searchProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";
import { catalogPageSize, readFilters } from "@/lib/filters";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";

const load = async (id: string, locale: string) => (isId(id) ? await getSupplier(id, locale) : null) ?? notFound();
export async function generateMetadata({ params }: PageProps<"/[locale]/suppliers/[id]">): Promise<Metadata> {
  const { id, locale } = await params, s = await load(id, locale), description = s.about?.replace(/\s+/g, " ").slice(0, 160);
  return { ...pageMeta(locale as Locale, `/suppliers/${s.id}`, s.name ?? undefined, !s.demo), description, openGraph: { title: s.name ?? undefined, description, images: s.photo ? [`${siteUrl()}/api/files/photo/${s.photo}?w=960`] : undefined } };
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/suppliers/[id]">) {
  const { id, locale } = await params, query = await searchParams, s = await load(id, locale), about = query.view === "about", { page } = readFilters(query);
  const [t, b, c, list, mine] = await Promise.all([getTranslations("catalog"), getTranslations("badge"), getTranslations("common"), about ? null : searchProducts(locale, { page }, { supplier: s.id }), savedIds("supplier", [s.id])]);
  const saved = await savedIds("product", list?.items.map((p) => p.id) ?? []), path = `/suppliers/${s.id}`;
  return (
    <Shell tab="none">
      <div className="page">
        <div className="profile">
          <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
            {s.photos.length > 0 && <Gallery ids={s.photos} type="photo" name={s.name ?? ""} />}
            <div className="stack" style={{ "--gap": "var(--space-3)", justifyItems: "start" } as React.CSSProperties}>
              <div className="row"><h1 className="text-h1"><bdi lang={s.nameLocale ?? undefined}>{s.name}</bdi></h1>
                <VerifiedBadge title={brandBadge(locale)} intro={b("intro")} open={b("open")}><ChecksList s={s} /></VerifiedBadge></div>
              <div className="row"><Made track={s.track} /><Place s={s} />{s.demo && <Tag>{c("demo")}</Tag>}</div>
              {s.categories.length > 0 && <Categories names={s.categories} />}
            </div>
          </div>
          <aside className="stack">
            <div className="action-card">
              <SupplierSpecs s={s} />
              <SaveButton kind="supplier" id={s.id} saved={mine.has(s.id)} name={s.name ?? ""} wide="primary" />
              <p className="text-body-sm is-secondary">{t("sampleAdvice")}</p>
            </div>
            <section className="verified-panel" id="verification" aria-label={brandBadge(locale)}>
              <header><span className="verified verified--lg"><ShieldIcon />{brandBadge(locale)}</span><p className="text-body-sm">{b("intro")}</p>
                {s.lastCheckedOn && <p className="text-caption">{b.rich("lastChecked", { date: () => <DateText value={s.lastCheckedOn!} /> })}</p>}</header>
              <ChecksList s={s} />
            </section>
          </aside>
          <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
            <nav className="tabs" aria-label={s.name ?? undefined}>
              <Link className="tab" href={path} scroll={false} aria-current={about ? undefined : "page"}>{t("products")}</Link>
              <Link className="tab" href={{ pathname: path, query: { view: "about" } }} scroll={false} aria-current={about ? "page" : undefined}>{t("about")}</Link>
            </nav>
            {!list ? <p className="prose" lang={s.aboutLocale ?? undefined} dir="auto">{s.about ?? t("noAbout")}</p>
              : list.items.length ? <CardGrid>{list.items.map((p) => <ProductCard key={p.id} p={p} saved={saved.has(p.id)} supplier={false} />)}</CardGrid>
              : <Empty icon={<ProductIcon size="lg" />} title={t("noProducts")} body={t("noProductsBody")} />}
            {list && <Pager path={path} page={page} total={list.total} size={catalogPageSize} />}
          </div>
        </div>
      </div>
    </Shell>
  );
}
