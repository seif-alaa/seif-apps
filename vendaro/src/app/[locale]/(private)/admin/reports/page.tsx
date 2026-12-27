import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { FlagIcon } from "@/components/icons";
import { FilterLinks, Pager, paging, Table } from "@/components/list";
import { DateText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { getReports } from "@/lib/reports";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/reports">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/reports", t("reports"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/reports">) {
  await requireSession("admin", "/admin/reports");
  const query = await searchParams, closed = query.status === "closed", { page, from } = paging(query.page), locale = await getLocale();
  const [t, a, n, { total, items }] = await Promise.all([getTranslations("messages"), getTranslations("admin"), getTranslations("nav"), getReports(locale, { open: !closed, from })]);
  return (
    <Dashboard area="admin" current="/admin/reports">
      <div className="stack"><h1 className="text-h1">{n("reports")}</h1><p className="is-secondary">{t("reportsIntro")}</p></div>
      <FilterLinks label={a("filterStatus")} path="/admin/reports" name="status" current={closed ? "closed" : ""} options={[["", t("reportsOpen")], ["closed", t("reportsClosed")]]} />
      {!items.length ? <Empty icon={<FlagIcon size="lg" />} title={a("emptyList")} body={t("reportsEmpty")} /> : (
        <Table label={n("reports")} head={[t("reason"), t("reportedBy"), a("supplier"), t("buyer"), t("reportedOn")]}>
          {items.map((r) => <tr key={r.id}><td><Link className="link" href={`/admin/reports/${r.id}`}>{t(`reason_${r.reason}`)}</Link></td><td>{r.side === "buyer" ? t("buyer") : a("supplier")}</td><td><bdi>{r.supplier ?? a("noName")}</bdi></td><td><bdi>{r.buyer ?? a("noName")}</bdi></td><td><DateText value={r.at} /></td></tr>)}
        </Table>
      )}
      <Pager path="/admin/reports" query={closed ? { status: "closed" } : undefined} page={page} total={total} />
    </Dashboard>
  );
}
