import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Documents, Photos } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { FileUpload } from "@/components/file-upload";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { editableApplication } from "@/lib/supplier-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/application/files">): Promise<Metadata> {
  const t = await getTranslations("application");
  return pageMeta((await params).locale as Locale, "/supplier/application/files", t("files"), false);
}
export default async function Page() {
  const { data } = await editableApplication("/supplier/application/files");
  const t = await getTranslations("application");
  const removable = data.application.status === "draft";
  const photos = (kind: "sample" | "factory", title: string, help: string) => {
    const list = data.photos.filter((p) => p.kind === kind);
    return (
      <section className="panel">
        <div className="panel-head"><h2 className="text-h3">{title}</h2></div>
        <div className="panel-body">
          <p className="is-secondary text-body-sm">{help}</p>
          {list.length ? <Photos photos={list} removable={removable} /> : <p className="is-muted text-body-sm">{t("noFiles")}</p>}
          <FileUpload target={kind} label={title} />
        </div>
      </section>
    );
  };
  return (
    <Dashboard area="supplier" current="/supplier/application">
      <h1 className="text-h1">{t("files")}</h1>
      {photos("sample", t("samplePhotos"), t("samplePhotosHelp"))}
      {data.track !== "without_factory" && photos("factory", t("factoryPhotos"), t("factoryPhotosHelp"))}
      <section className="panel">
        <div className="panel-head"><h2 className="text-h3">{t("documents")}</h2></div>
        <div className="panel-body">
          <p className="is-secondary text-body-sm">{t("documentsHelp")}</p>
          <FileUpload target="document" label={t("documents")} />
          {!data.documents.length && <p className="is-muted text-body-sm">{t("noFiles")}</p>}
        </div>
        {data.documents.length > 0 && <Documents documents={data.documents} removable={removable} />}
      </section>
      <div className="row"><Link className="btn btn--primary" href="/supplier/application">{t("back")}</Link></div>
    </Dashboard>
  );
}
