import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Photo } from "@/components/catalog";
import { Dashboard } from "@/components/dashboard";
import { FileUpload } from "@/components/file-upload";
import { Form, Submit, TextArea } from "@/components/form";
import { Banner, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { approvedSupplier } from "@/lib/own-products";
import { pageMeta } from "@/lib/page-meta";
import { changePhoto, saveAbout } from "@/lib/product-actions";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/profile">): Promise<Metadata> {
  const t = await getTranslations("products");
  return pageMeta((await params).locale as Locale, "/supplier/profile", t("profileTitle"), false);
}
export default async function Page() {
  const { id, supabase, isPublic } = await approvedSupplier("/supplier/profile", true);
  const [t, c, texts, photos] = await Promise.all([getTranslations("products"), getTranslations("common"), supabase.from("supplier_texts").select("locale, about").eq("supplier_id", id),
    supabase.from("supplier_photos").select("id, kind, on_profile").eq("supplier_id", id).order("uploaded_at")]);
  if (texts.error ?? photos.error) throw texts.error ?? photos.error;
  const about = (l: string) => texts.data!.find((x) => x.locale === l)?.about ?? "";
  const list = (rows: { id: string; kind: string; on_profile: boolean }[]) => (
    <ul className="lines own-photos">
      {rows.map((p, i) => {
        const n = i + 1, own = p.kind === "profile";
        return (
          <li key={p.id}>
            <Photo id={p.id} type="photo" sizes="96px" alt={t("photoN", { n })} />
            {!own && p.on_profile && <Tag kind="success">{t("shown")}</Tag>}
            <form action={changePhoto}>
              <input type="hidden" name="id" value={p.id} /><input type="hidden" name="todo" value={own ? "remove-profile" : p.on_profile ? "hide" : "show"} />
              <button className="btn btn--secondary btn--sm" aria-label={own ? undefined : p.on_profile ? t("hidePhoto", { n }) : t("showPhoto", { n })}>{own ? t("removePhoto", { n }) : p.on_profile ? t("hide") : t("show")}</button>
            </form>
          </li>
        );
      })}
    </ul>
  );
  const own = photos.data!.filter((p) => p.kind === "profile"), sent = photos.data!.filter((p) => p.kind !== "profile");
  return (
    <Dashboard area="supplier" current="/supplier/profile">
      <div className="results-head"><h1 className="text-h1">{t("profileTitle")}</h1>{isPublic && <Link className="btn btn--secondary" href={`/suppliers/${id}`}>{t("view")}</Link>}</div>
      {!isPublic && <Banner kind="warning" title={t("noPlanTitle")}>{t("noPlanBody")}</Banner>}
      <Form action={saveAbout} saved={c("saved")}>
        <TextArea name="aboutEn" label={t("aboutEn")} help={t("aboutHelp")} maxLength={4000} initial={about("en")} />
        <TextArea name="aboutAr" label={t("aboutAr")} maxLength={4000} initial={about("ar")} />
        <Submit>{t("save")}</Submit>
      </Form>
      <section className="panel limit">
        <div className="panel-head"><h2 className="text-h3">{t("profilePhotos")}</h2></div>
        <div className="panel-body"><p className="is-secondary text-body-sm">{t("profilePhotosHelp")}</p>{own.length < 10 && <FileUpload target="profile" label={t("profilePhotos")} />}</div>
        {own.length > 0 && list(own)}
      </section>
      {sent.length > 0 && (
        <section className="panel limit">
          <div className="panel-head"><h2 className="text-h3">{t("applicationPhotos")}</h2></div>
          <div className="panel-body"><p className="is-secondary text-body-sm">{t("applicationPhotosHelp")}</p></div>
          {list(sent)}
        </section>
      )}
    </Dashboard>
  );
}
