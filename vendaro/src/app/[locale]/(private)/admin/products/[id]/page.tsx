import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Photo } from "@/components/catalog";
import { Dashboard } from "@/components/dashboard";
import { Form, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { ProductState } from "@/components/product-status";
import { Banner, DateText, Details, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { approveProduct, hideProduct, refuseProduct, unhideProduct } from "@/lib/admin-actions";
import { priceText, rangeText } from "@/lib/format";
import { isId, label, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/products/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/products", t("products"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/products/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/products/${id}`);
  if (!isId(id)) notFound();
  const [t, p, a, c, locale, found] = await Promise.all([getTranslations("admin"), getTranslations("products"), getTranslations("catalog"), getTranslations("common"), getLocale(), (await db()).from("products")
    .select("*, units(names), categories(names), product_texts(locale, name, description), product_customisations(customisation_options(names)), product_photos(id), suppliers(is_demo, supplier_texts(locale, display_name))")
    .eq("id", id).order("position", { referencedTable: "product_photos" }).maybeSingle()]);
  if (found.error) throw found.error;
  const x = found.data;
  if (!x) notFound();
  const text = (l: string) => x.product_texts.find((y) => y.locale === l), name = [text(locale), ...x.product_texts].find((y) => y?.name), supplier = pickName(x.suppliers.supplier_texts, locale);
  const num = (v: string) => <span key={v} className="num" dir="ltr">{v}</span>;
  return (
    <Dashboard area="admin" current="/admin/products">
      <div className="row"><h1 className="text-h1"><bdi lang={name?.locale}>{name?.name}</bdi></h1><ProductState p={x} />{x.suppliers.is_demo && <Tag>{c("demo")}</Tag>}</div>
      {x.hidden_at && <Banner kind="error" title={p("hidden")}><p className="prose"><bdi>{x.hidden_reason}</bdi></p></Banner>}
      <div className="dash-cols">
        <aside className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          {x.review === "waiting" && (
            <section className="action-card">
              <h2 className="text-h3">{t("productApprove")}</h2><p className="text-body-sm is-secondary">{t("productApproveBody")}</p>
              <Form action={approveProduct} hidden={{ id }}><Submit block>{t("productApprove")}</Submit></Form>
              <FormDialog action={refuseProduct} hidden={{ id }} open={t("productRefuse")} title={t("productRefuseTitle")} body={t("productRefuseBody")} keep={c("cancel")} confirm={t("productRefuse")}><TextArea name="reason" label={t("why")} maxLength={1000} /></FormDialog>
            </section>
          )}
          <div className="row">
            {x.hidden_at ? <Form action={unhideProduct} hidden={{ id }}><Submit kind="secondary">{t("productUnhide")}</Submit></Form>
              : <FormDialog action={hideProduct} hidden={{ id }} open={t("productHide")} title={t("productHideTitle")} body={t("productHideBody")} keep={c("cancel")} confirm={t("productHide")}><TextArea name="reason" label={t("why")} maxLength={1000} /></FormDialog>}
          </div>
        </aside>
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          <Details rows={[
            [t("supplier"), <Link key="s" className="link" href={`/admin/suppliers/${x.supplier_id}`}><bdi lang={supplier?.lang}>{supplier?.text ?? t("noName")}</bdi></Link>],
            [t("sentOn"), x.submitted_at && <DateText value={x.submitted_at} />], [p("nameEn"), text("en")?.name && <bdi lang="en">{text("en")!.name}</bdi>], [p("nameAr"), text("ar")?.name && <bdi lang="ar">{text("ar")!.name}</bdi>],
            [p("category"), label(x.categories.names, locale)], [p("moq"), x.moq && <>{num(x.moq.toLocaleString("en"))} {label(x.units?.names, locale)}</>],
            [p("priceTitle"), x.price_min && x.currency_code ? num(priceText(x.price_min, x.price_max, x.currency_code)) : a("askSupplier")], [p("leadTitle"), x.lead_time_min_days && num(rangeText(x.lead_time_min_days, x.lead_time_max_days))], [p("deliveryTitle"), x.delivery_min_days && num(rangeText(x.delivery_min_days, x.delivery_max_days))],
            [p("options"), x.product_customisations.map((o) => label(o.customisation_options.names, locale)).join(a("comma"))], [p("samples"), x.sample_available ? t("yes") : t("no")],
            [p("descriptionEn"), text("en")?.description && <bdi key="e" lang="en">{text("en")!.description}</bdi>], [p("descriptionAr"), text("ar")?.description && <bdi key="d" lang="ar">{text("ar")!.description}</bdi>],
          ]} />
          <section className="stack"><h2 className="text-h3">{p("photos")}</h2>
            {x.product_photos.length ? <ul className="grid photos">{x.product_photos.map((ph, i) => <li key={ph.id}><Photo id={ph.id} type="product" sizes="200px" alt={p("photoN", { n: i + 1 })} link /></li>)}</ul> : <p className="is-muted">{p("noPhotos")}</p>}
          </section>
        </div>
      </div>
    </Dashboard>
  );
}
