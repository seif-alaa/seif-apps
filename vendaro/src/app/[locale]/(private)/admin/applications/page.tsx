import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { ApplicationIcon } from "@/components/icons";
import { FilterLinks, Pager, paging, Table } from "@/components/list";
import { DateText, Empty, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import type { Stage } from "@/lib/application";
import { label, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/applications">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/applications", t("applications"), false);
}
const stages: Stage[] = ["applied", "interview", "quality_check", "approved", "rejected", "draft"];
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/applications">) {
  await requireSession("admin", "/admin/applications");
  const query = await searchParams;
  const stage = stages.find((s) => s === query.stage), { page, from, to } = paging(query.page);
  const rows = (await db()).from("applications")
    .select("id, status, submitted_at, suppliers(track, cities(names), supplier_texts(locale, display_name)), information_requests(answered_at)", { count: "exact" });
  const [t, n, c, tr, locale, list] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("common"), getTranslations("track"), getLocale(),
    // The longest wait comes first.
    (stage ? rows.eq("status", stage) : rows.neq("status", "draft")).order("submitted_at", { ascending: true }).order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error; // PGRST103: a page past the end
  const data = list.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/applications">
      <h1 className="text-h1">{n("applications")}</h1>
      <FilterLinks label={t("filter")} path="/admin/applications" name="stage" current={stage ?? ""} options={[["", c("all")], ...stages.map((s): [string, string] => [s, t(s)])]} />
      {!data.length ? <Empty icon={<ApplicationIcon size="lg" />} title={t("emptyList")} body={stage ? t("emptyApplications") : t("emptyApplicationsAll")} /> : (
        <Table label={n("applications")} head={[t("company"), t("track"), t("city"), t("sent"), t("status")]}>
          {data.map((a) => {
            const name = pickName(a.suppliers.supplier_texts, locale);
            const waiting = a.information_requests.some((r) => !r.answered_at);
            return (
              <tr key={a.id}>
                <td><Link className="link" href={`/admin/applications/${a.id}`}><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></Link></td>
                <td>{a.suppliers.track && tr(a.suppliers.track as "own_factory")}</td>
                <td>{label(a.suppliers.cities?.names, locale)}</td>
                <td>{a.submitted_at && <DateText value={a.submitted_at} />}</td>
                <td>{waiting ? <Tag kind="warning">{t("waitingSupplier")}</Tag> : <Tag kind={a.status === "approved" ? "success" : a.status === "rejected" ? "error" : undefined}>{t(a.status as Stage)}</Tag>}</td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pager path="/admin/applications" query={stage ? { stage } : undefined} page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
