import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CardGrid, ProductCard, SupplierCard } from "@/components/catalog";
import { HeartIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { Banner, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSaved } from "@/lib/catalog";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/saved">): Promise<Metadata> {
  const t = await getTranslations("saved");
  return pageMeta((await params).locale as Locale, "/saved", t("title"), false);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/saved">) {
  const products = (await searchParams).view === "products";
  await requireSession("buyer", products ? "/saved?view=products" : "/saved");
  const [t, saved] = await Promise.all([getTranslations("saved"), getSaved((await params).locale)]);
  const hidden = products ? saved.hiddenProducts : saved.hiddenSuppliers, any = products ? saved.products.length : saved.suppliers.length;
  return (
    <Shell tab="saved">
      <div className="page listing">
        <h1 className="text-h1">{t("title")}</h1>
        <nav className="tabs" aria-label={t("title")}>
          <Link className="tab" href="/saved" aria-current={products ? undefined : "page"}>{t("suppliers")}</Link>
          <Link className="tab" href="/saved?view=products" aria-current={products ? "page" : undefined}>{t("products")}</Link>
        </nav>
        {hidden > 0 && <Banner kind="info">{t("hidden", { n: hidden })}</Banner>}
        {any ? <CardGrid>{products ? saved.products.map((p) => <ProductCard key={p.id} p={p} saved />) : saved.suppliers.map((s) => <SupplierCard key={s.id} s={s} saved />)}</CardGrid>
          : products ? <Empty icon={<HeartIcon size="lg" />} title={t("emptyProducts")} body={t("emptyProductsBody")}><Link className="btn btn--secondary" href="/search">{t("findProducts")}</Link></Empty>
          : <Empty icon={<HeartIcon size="lg" />} title={t("emptySuppliers")} body={t("emptySuppliersBody")}><Link className="btn btn--secondary" href="/suppliers">{t("findSuppliers")}</Link></Empty>}
      </div>
    </Shell>
  );
}
