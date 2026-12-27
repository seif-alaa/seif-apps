import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { HistoryIcon } from "@/components/icons";
import { Pager, paging, Table } from "@/components/list";
import { DateTimeText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/log">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/log", t("log"), false);
}
const pages: Record<string, string> = { application: "/admin/applications", supplier: "/admin/suppliers", product: "/admin/products", category: "/admin/categories", sourcing_request: "/admin/requests" };
/** Entries about one page instead of one thing. */
const fixed: Record<string, string> = { plan: "/admin/subscriptions/settings" };
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/log">) {
  await requireSession("admin", "/admin/log");
  const { page, from, to } = paging((await searchParams).page);
  const supabase = await db();
  const [t, n, c, x, list] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("common"), getTranslations("actions"),
    supabase.from("admin_log").select("id, admin_id, action, target_type, target_id, created_at", { count: "exact" }).order("id", { ascending: false }).range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const data = list.data ?? [];
  const people = await supabase.from("profiles").select("id, display_name").in("id", [...new Set(data.flatMap((r) => r.admin_id ?? []))]);
  if (people.error) throw people.error;
  const names = new Map(people.data.map((p) => [p.id, p.display_name]));
  return (
    <Dashboard area="admin" current="/admin/log">
      <div className="stack"><h1 className="text-h1">{n("log")}</h1><p className="is-secondary">{c("cairoTime")}</p></div>
      {!data.length ? <Empty icon={<HistoryIcon size="lg" />} title={t("emptyList")} body={t("logEmpty")} /> : (
        <Table label={n("log")} head={[t("action"), t("who"), t("when"), c("open")]}>
          {data.map((r) => {
            const text = x.has(r.action as "unknown") ? x(r.action as "unknown") : x("unknown");
            return (
              <tr key={r.id}><td>{text}</td><td><bdi>{names.get(r.admin_id ?? "") ?? t("noName")}</bdi></td><td><DateTimeText value={r.created_at} /></td>
                <td>{(fixed[r.target_type] ?? pages[r.target_type]) && <Link className="link" href={fixed[r.target_type] ?? `${pages[r.target_type]}/${r.target_id}`} aria-label={`${c("open")}: ${text}`}>{c("open")}</Link>}</td></tr>
            );
          })}
        </Table>
      )}
      <Pager path="/admin/log" page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
