import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { ProductIcon } from "@/components/icons";
import { Pager, paging, Table } from "@/components/list";
import { ProductState } from "@/components/product-status";
import { NoPlan } from "@/components/plan";
import { Banner, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label } from "@/lib/names";
import { approvedSupplier, goesLiveAtOnce } from "@/lib/own-products";
import { pageMeta } from "@/lib/page-meta";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/products">): Promise<Metadata> {
  const t = await getTranslations("products");
  return pageMeta((await params).locale as Locale, "/supplier/products", t("title"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/supplier/products">) {
  const { id, supabase, owner, isPublic } = await approvedSupplier("/supplier/products"), { page, from, to } = paging((await searchParams).page);
  const [t, locale, atOnce, list] = await Promise.all([getTranslations("products"), getLocale(), goesLiveAtOnce(id),
    supabase.from("products").select("id, status, review, hidden_at, moq, units(names), product_texts(locale, name), product_views(views)", { count: "exact" }).eq("supplier_id", id)
      .gte("product_views.day", isoDay(-29)).order("updated_at", { ascending: false }).order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const rows = list.data ?? [];
  return (
    <Dashboard area="supplier" current="/supplier/products">
      <div className="results-head"><h1 className="text-h1">{t("title")}</h1><Link className="btn btn--primary" href="/supplier/products/new">{t("add")}</Link></div>
      {!isPublic && <NoPlan owner={owner} />}
      {!atOnce && <Banner kind="info">{t("firstThree")}</Banner>}
      {!rows.length ? <Empty icon={<ProductIcon size="lg" />} title={t("empty")} body={t("emptyBody")} /> : (
        <Table label={t("title")} head={[t("product"), t("status"), t("moq"), t("views")]}>
          {rows.map((p) => {
            const name = p.product_texts.find((x) => x.locale === locale && x.name) ?? p.product_texts.find((x) => x.name);
            return (
              <tr key={p.id}>
                <td><Link className="link" href={`/supplier/products/${p.id}`}><bdi lang={name?.locale}>{name?.name}</bdi></Link></td><td><ProductState p={p} /></td>
                <td>{p.moq && <><span className="num" dir="ltr">{p.moq.toLocaleString("en")}</span> {label(p.units?.names, locale)}</>}</td><td><span className="num">{p.product_views.reduce((sum, v) => sum + v.views, 0).toLocaleString("en")}</span></td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pager path="/supplier/products" page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
