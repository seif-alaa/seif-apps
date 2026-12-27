import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Answers, Progress } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Form, Submit, TextArea } from "@/components/form";
import { Banner, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { canEdit, missingAnswers } from "@/lib/application";
import { pageMeta } from "@/lib/page-meta";
import { sendAnswer, sendApplication } from "@/lib/supplier-actions";
import { ownApplication, unitNames } from "@/lib/supplier-page";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/application">): Promise<Metadata> {
  const t = await getTranslations("application");
  return pageMeta((await params).locale as Locale, "/supplier/application", t("title"), false);
}
const parts = [
  ["company", "/supplier/application/company", ["name", "legal_name", "track", "city", "contact_name", "contact_email", "contact_phone"]],
  ["production", "/supplier/application/production", ["categories", "moq", "lead_time", "factory_address", "machines", "capacity", "sourcing_method", "makers"]],
  ["files", "/supplier/application/files", ["sample_photos", "factory_photos", "documents"]],
] as const;

export default async function Page() {
  const { data, locale } = await ownApplication("/supplier/application");
  const [t, m, c, s] = await Promise.all([getTranslations("application"), getTranslations("missing"), getTranslations("common"), getTranslations("supplier")]);
  if (!canEdit(data)) {
    const units = Object.fromEntries((await unitNames(locale)).map((u) => [u.value, u.label]));
    return (
      <Dashboard area="supplier" current="/supplier/application">
        <h1 className="text-h1">{t("title")}</h1>
        <Progress data={data} />
        {["applied", "interview", "quality_check"].includes(data.application.status) && <Banner kind="info">{t("locked")}</Banner>}
        <Answers data={data} units={units} />
      </Dashboard>
    );
  }
  const missing = await missingAnswers(data.supplierId);
  const next = parts.find(([, , keys]) => keys.some((k) => missing.includes(k)))?.[1];
  return (
    <Dashboard area="supplier" current="/supplier/application">
      <div className="stack"><h1 className="text-h1">{t("title")}</h1>{!data.openRequest && <p className="is-secondary">{t("intro")}</p>}</div>
      {data.openRequest && <Banner kind="warning" title={s("infoTitle")}><p className="prose"><bdi>{data.openRequest.message}</bdi></p></Banner>}
      <section className="panel limit">
        <ul className="lines">
          {parts.map(([key, href, keys]) => {
            const left = keys.filter((k) => missing.includes(k));
            return (
              <li key={key}>
                <span className="stack" style={{ "--gap": "var(--space-1)", flex: "1 1 240px" } as React.CSSProperties}>
                  <b>{t(key)}</b>
                  {left.length > 0 && <span className="is-secondary text-body-sm">{t("missing", { list: left.map((k) => m(k)).join(locale === "ar" ? "، " : ", ") })}</span>}
                </span>
                <span className="row">
                  {!left.length && <Tag kind="success">{t("done")}</Tag>}
                  <Link className={`btn btn--sm btn--${href === next ? "primary" : "secondary"}`} href={href} aria-label={`${c("edit")}: ${t(key)}`}>{c("edit")}</Link>
                </span>
              </li>
            );
          })}
        </ul>
      </section>
      {!next && (data.openRequest
        ? <Form action={sendAnswer}><TextArea name="answer" label={t("answerTitle")} help={t("answerHelp")} maxLength={2000} rule="message" /><Submit>{t("sendAnswer")}</Submit></Form>
        : <Form action={sendApplication}><p className="is-secondary text-body-sm">{t("sendNote")}</p><Submit>{t("send")}</Submit></Form>)}
    </Dashboard>
  );
}
