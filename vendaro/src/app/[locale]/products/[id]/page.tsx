import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { CardGrid, ChecksList, Gallery, Made, Place, ProductCard, ProductSpecs } from "@/components/catalog";
import { MessageAction } from "@/components/message-action";
import { Shell } from "@/components/shell";
import { Banner, Details, Tag } from "@/components/ui";
import { VerifiedBadge } from "@/components/verified-badge";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { brandBadge } from "@/lib/brand";
import { getProduct, savedIds, searchProducts } from "@/lib/catalog";
import { siteUrl } from "@/lib/env";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { countView } from "@/lib/stats";

const load = async (id: string, locale: string) => (isId(id) ? await getProduct(id, locale) : null) ?? notFound();
export async function generateMetadata({ params }: PageProps<"/[locale]/products/[id]">): Promise<Metadata> {
  const { id, locale } = await params, p = await load(id, locale);
  const description = p.description?.replace(/\s+/g, " ").slice(0, 160);
  // Demo listings stay out of search engines.
  return { ...pageMeta(locale as Locale, `/products/${p.id}`, p.name, !p.demo), description, openGraph: { title: p.name, description, images: p.photo ? [`${siteUrl()}/api/files/product/${p.photo}?w=960`] : undefined } };
}
export default async function Page({ params }: PageProps<"/[locale]/products/[id]">) {
  const { id, locale } = await params, p = await load(id, locale), s = p.maker;
  const [t, b, c, more] = await Promise.all([getTranslations("catalog"), getTranslations("badge"), getTranslations("common"), searchProducts(locale, {}, { supplier: s.id, limit: 4 }).catch(() => null)]);
  const others = (more?.items ?? []).filter((x) => x.id !== p.id).slice(0, 3);
  const saved = await savedIds("product", [p.id, ...others.map((x) => x.id)]);
  await countView(p.id);
  return (
    <Shell>
      <div className="page">
        <div className="profile">
          <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
            <Gallery ids={p.photos} type="product" name={p.name} />
            <div className="stack" style={{ "--gap": "var(--space-3)", justifyItems: "start" } as React.CSSProperties}>
              <Link className="link text-body-sm" href={{ pathname: "/search", query: { category: p.categorySlug } }}>{p.category}</Link>
              <h1 className="text-h1"><bdi lang={p.nameLocale}>{p.name}</bdi></h1>
              {(p.demo || !p.takingOrders) && <div className="row">{!p.takingOrders && <Tag>{t("notTaking")}</Tag>}{p.demo && <Tag>{c("demo")}</Tag>}</div>}
            </div>
          </div>
          <aside className="stack">
            <div className="action-card">
              {!p.takingOrders && <Banner kind="info">{t("notTakingBody")}</Banner>}
              <ProductSpecs p={p} reply={s.replyMinutes} delivery={{ min: p.deliveryMin, max: p.deliveryMax, country: s.country }} />
              <MessageAction s={s} p={p} saved={saved.has(p.id)} />
              <p className="text-body-sm is-secondary">{t("sampleAdvice")}</p>
            </div>
            <section className="action-card" aria-labelledby="maker">
              <h2 id="maker" className="text-caption is-muted">{t("madeBy")}</h2>
              <div className="row"><Link className="text-h3" href={`/suppliers/${s.id}`}><bdi lang={s.nameLocale ?? undefined}>{s.name}</bdi></Link>
                <VerifiedBadge title={brandBadge(locale)} intro={b("intro")} open={b("open")}><ChecksList s={s} /></VerifiedBadge></div>
              <div className="row"><Made track={s.track} /><Place s={s} /></div>
              <Link className="btn btn--secondary btn--block" href={`/suppliers/${s.id}`}>{t("viewSupplier")}</Link>
            </section>
          </aside>
          <div className="stack" style={{ "--gap": "var(--space-8)" } as React.CSSProperties}>
            {p.description && <section className="stack"><h2 className="text-h2">{t("description")}</h2><p className="prose" lang={p.descriptionLocale ?? undefined} dir="auto">{p.description}</p></section>}
            <Details rows={[[t("options"), p.options.join(t("comma"))], [t("samples"), p.samples ? t("samplesYes") : t("samplesNo")]]} />
            {others.length > 0 && <section className="stack"><h2 className="text-h2">{t("more")}</h2><CardGrid>{others.map((x) => <ProductCard key={x.id} p={x} saved={saved.has(x.id)} supplier={false} />)}</CardGrid></section>}
          </div>
        </div>
      </div>
    </Shell>
  );
}
