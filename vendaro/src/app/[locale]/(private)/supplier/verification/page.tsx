import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Documents } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { FileUpload } from "@/components/file-upload";
import { Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { ShieldIcon } from "@/components/icons";
import { Banner, DateText, Empty } from "@/components/ui";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requestChange } from "@/lib/supplier-actions";
import { ownApplication } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/verification">): Promise<Metadata> {
  const t = await getTranslations("verification");
  return pageMeta((await params).locale as Locale, "/supplier/verification", t("title"), false);
}
export default async function Page() {
  const { data } = await ownApplication("/supplier/verification");
  const [t, a, tr, c] = await Promise.all([getTranslations("verification"), getTranslations("application"), getTranslations("track"), getTranslations("common")]);
  if (!data.state.approved_at) {
    return <Dashboard area="supplier" current="/supplier/verification"><h1 className="text-h1">{t("title")}</h1><Empty icon={<ShieldIcon size="lg" />} title={t("notYet")} body={t("notYetBody")} /></Dashboard>;
  }
  const last = await (await db()).from("supplier_change_requests").select("*").eq("supplier_id", data.supplierId).neq("status", "withdrawn").order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (last.error) throw last.error;
  const change = last.data, pending = change?.status === "pending" ? change : null;
  return (
    <Dashboard area="supplier" current="/supplier/verification">
      <div className="stack">
        <h1 className="text-h1">{t("title")}</h1>
        {data.checks.last_checked_on && <p>{t.rich("checked", { date: () => <DateText value={data.checks.last_checked_on!} /> })}</p>}
        <p className="is-secondary">{t("rule")}</p>
      </div>
      {pending ? <Banner kind="warning" title={t("pendingTitle")}>{t.rich("pendingBody", { date: () => <DateText value={pending.created_at} /> })}</Banner>
        : change?.status === "rejected" ? <Banner kind="error" title={t("rejectedTitle")}><p className="prose"><bdi>{change.decision_note}</bdi></p></Banner>
        : change?.status === "approved" ? <Banner kind="success" title={t("approvedTitle")} />
        : <Banner kind="info">{t("nothing")}</Banner>}
      <section className="stack">
        <h2 className="text-h2">{t("form")}</h2>
        <Form action={requestChange} saved={t("saved")}>
          <Field name="legalName" label={a("legalName")} help={a("legalNameHelp")} maxLength={200} required initial={pending?.legal_name ?? data.details?.legal_name ?? ""} />
          <SelectField name="track" label={a("track")} placeholder={c("choose")} initial={pending?.track ?? data.track ?? ""} options={(["own_factory", "without_factory"] as const).map((v) => ({ value: v, label: tr(v) }))} />
          <TextArea name="factoryAddress" label={a("factoryAddress")} help={a("factoryAddressHelp")} maxLength={500} initial={pending?.factory_address ?? data.details?.factory_address ?? ""} />
          <Submit>{t("send")}</Submit>
        </Form>
      </section>
      <section className="panel">
        <div className="panel-head"><h2 className="text-h3">{t("documents")}</h2></div>
        <div className="panel-body"><p className="is-secondary text-body-sm">{t("documentsHelp")}</p><FileUpload target="document" label={t("documents")} /></div>
        <Documents documents={data.documents} />
      </section>
    </Dashboard>
  );
}
