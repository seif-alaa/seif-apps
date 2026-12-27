import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Photo } from "@/components/catalog";
import { Dashboard } from "@/components/dashboard";
import { FileUpload } from "@/components/file-upload";
import { Form, Submit } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { ProductForm } from "@/components/product-form";
import { productState, ProductState } from "@/components/product-status";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { isId } from "@/lib/names";
import { approvedSupplier, goesLiveAtOnce } from "@/lib/own-products";
import { pageMeta } from "@/lib/page-meta";
import { changePhoto, deleteProduct, setStatus } from "@/lib/product-actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/products/[id]">): Promise<Metadata> {
  const t = await getTranslations("products");
  return pageMeta((await params).locale as Locale, "/supplier/products", t("product"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/supplier/products/[id]">) {
  const { id } = await params, own = await approvedSupplier(`/supplier/products/${id}`);
  if (!isId(id)) notFound();
  const [t, locale, atOnce, found] = await Promise.all([getTranslations("products"), getLocale(), goesLiveAtOnce(own.id),
    own.supabase.from("products").select("*, product_texts(locale, name, description), product_customisations(option_code), product_photos(id)").eq("id", id).eq("supplier_id", own.id)
      .order("position", { referencedTable: "product_photos" }).order("uploaded_at", { referencedTable: "product_photos" }).maybeSingle()]);
  if (found.error) throw found.error;
  const p = found.data;
  if (!p) notFound();
  const name = p.product_texts.find((x) => x.locale === locale && x.name) ?? p.product_texts.find((x) => x.name), state = productState(p), publishes = p.status === "draft" && p.review !== "waiting" && !p.hidden_at;
  const change = (status: string, text: string) => <Form action={setStatus} hidden={{ id: p.id, status }}><Submit kind="secondary" block>{text}</Submit></Form>;
  return (
    <Dashboard area="supplier" current="/supplier/products">
      <h1 className="text-h1"><bdi lang={name?.locale}>{name?.name}</bdi></h1>
      {p.hidden_at && <Banner kind="error" title={t("hidden")}><p className="prose"><bdi>{p.hidden_reason}</bdi></p></Banner>}
      {state === "refused" && <Banner kind="warning" title={t("refused")}><p className="prose"><bdi>{p.review_note}</bdi></p></Banner>}
      {!own.isPublic && p.status !== "draft" && <Banner kind="warning" title={t("noPlanTitle")}>{t("noPlanBody")}</Banner>}
      <div className="dash-cols">
        <aside className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          <section className="action-card">
            <div className="row" style={{ justifyContent: "space-between" }}><h2 className="text-h3">{t("status")}</h2><ProductState p={p} /></div>
            {state !== "hidden" && <p className="text-body-sm is-secondary">{state === "draft" || state === "refused" ? `${t("draftNote")}${atOnce ? "" : ` ${t("firstThree")}`}` : state === "waiting" ? t("waitingNote") : state === "live" ? t("liveNote") : t("pausedNote")}</p>}
            {p.status !== "draft" && !p.hidden_at && own.isPublic && <Link className="btn btn--secondary btn--block" href={`/products/${p.id}`}>{t("view")}</Link>}
            {p.status === "live" && change("not_taking_orders", t("pause"))}
            {p.status === "not_taking_orders" && change("live", t("resume"))}
            {p.status !== "draft" && change("draft", t("unpublish"))}
            {state === "waiting" && change("draft", t("cancelReview"))}
          </section>
          <section className="action-card" aria-labelledby="photos">
            <h2 id="photos" className="text-h3">{t("photos")}</h2>
            <p className="text-body-sm is-secondary">{t("photosHelp")}</p>
            {p.product_photos.length ? (
              <ul className="lines own-photos">
                {p.product_photos.map((x, i) => (
                  <li key={x.id}>
                    <Photo id={x.id} type="product" sizes="96px" alt={t("photoN", { n: i + 1 })} />
                    <div className="stack" style={{ "--gap": "var(--space-1)", justifyItems: "start" } as React.CSSProperties}>
                      {i === 0 ? <span className="text-body-sm">{t("mainPhoto")}</span> : <PhotoButton id={x.id} todo="main">{t("makeMain")}</PhotoButton>}
                      <PhotoButton id={x.id} todo="remove">{t("removePhoto", { n: i + 1 })}</PhotoButton>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="is-muted text-body-sm">{t("noPhotos")}</p>}
            {p.product_photos.length < 8 && <FileUpload target="product" label={t("photos")} product={p.id} />}
          </section>
          {!p.hidden_at && <FormDialog action={deleteProduct} hidden={{ id: p.id }} open={t("delete")} title={t("deleteTitle")} body={t("deleteBody")} keep={t("keep")} confirm={t("delete")} />}
        </aside>
        <ProductForm product={p}>
          <div className="row">
            {publishes ? <><Submit intent="publish">{atOnce || p.review === "approved" ? t("publish") : t("sendReview")}</Submit><Submit kind="secondary" intent="save">{t("save")}</Submit></> : <Submit>{t("save")}</Submit>}
          </div>
        </ProductForm>
      </div>
    </Dashboard>
  );
}
function PhotoButton({ id, todo, children }: { id: string; todo: string; children: React.ReactNode }) {
  return <form action={changePhoto}><input type="hidden" name="id" value={id} /><input type="hidden" name="todo" value={todo} /><button className="btn btn--quiet btn--sm">{children}</button></form>;
}
