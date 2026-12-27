import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { Form, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { ReportReader } from "@/components/report-reader";
import { Banner, DateTimeText, Details } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { closeReport, reopenConversation } from "@/lib/message-actions";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { getReports } from "@/lib/reports";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/reports/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/reports", t("reports"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/reports/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/reports/${id}`);
  const r = isId(id) ? (await getReports(await getLocale(), { report: id })).items[0] : undefined;
  if (!r) notFound();
  const [t, a, c] = await Promise.all([getTranslations("messages"), getTranslations("admin"), getTranslations("common")]), supplier = r.supplier ?? a("noName"), buyer = r.buyer ?? a("noName");
  const close = (whole: boolean) => (
    <FormDialog key={String(whole)} action={closeReport} hidden={{ id: r.id, close: whole ? "yes" : "no" }} open={whole ? t("closeBoth") : t("closeReport")} title={whole ? t("closeBothTitle") : t("closeReportTitle")} body={whole ? t("closeBothBody") : t("closeReportBody")}
      keep={c("cancel")} confirm={whole ? t("closeBoth") : t("closeReport")} kind={whole ? "danger" : "primary"}><TextArea name="note" label={t("reportNote")} help={t("reportNoteHelp")} maxLength={2000} /></FormDialog>
  );
  return (
    <Dashboard area="admin" current="/admin/reports">
      <h1 className="text-h1">{t(`reason_${r.reason}`)}</h1>
      {r.conversationClosed && <Banner kind="warning">{t("isClosed")}</Banner>}
      <Details rows={[[t("reportedBy"), `${r.side === "buyer" ? buyer : supplier} (${r.side === "buyer" ? t("buyer") : a("supplier")})`], [a("supplier"), <Link key="s" className="link" href={`/admin/suppliers/${r.supplierId}`}><bdi>{supplier}</bdi></Link>], [t("buyer"), <bdi key="b">{buyer}</bdi>],
        [t("reportedOn"), <DateTimeText key="d" value={r.at} />], [t("details"), r.details && <bdi key="x">{r.details}</bdi>], [t("closedOn"), r.closedAt && <DateTimeText value={r.closedAt} />], [t("reportNote"), r.note && <bdi key="n">{r.note}</bdi>]]} />
      {!r.closedAt ? <><ReportReader id={r.id} buyer={buyer} supplier={supplier} /><div className="row">{close(false)}{!r.conversationClosed && close(true)}</div></>
        : <p className="is-secondary">{t("privateAgain")}</p>}
      {r.conversationClosed && <Form action={reopenConversation} hidden={{ id: r.id }}><Submit kind="secondary">{t("reopen")}</Submit></Form>}
    </Dashboard>
  );
}
