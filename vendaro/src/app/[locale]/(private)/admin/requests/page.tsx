import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { RequestIcon } from "@/components/icons";
import { FilterLinks, Pager, paging, Table } from "@/components/list";
import { RequestState } from "@/components/requests";
import { DateText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

const states = ["open", "matched", "closed"] as const;
export async function generateMetadata({ params }: PageProps<"/[locale]/admin/requests">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/requests", t("requests"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/requests">) {
  await requireSession("admin", "/admin/requests");
  const query = await searchParams, status = states.find((s) => s === query.status) ?? "", { page, from, to } = paging(query.page);
  let rows = (await db()).from("sourcing_requests").select("id, product, status, created_at, needed_by, categories(names)", { count: "exact" });
  rows = status ? rows.eq("status", status).order("created_at", { ascending: status === "open" }) : rows.order("created_at", { ascending: false }); // oldest first when someone waits
  const [t, a, n, c, locale, list] = await Promise.all([getTranslations("requests"), getTranslations("admin"), getTranslations("nav"), getTranslations("common"), getLocale(), rows.order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const data = list.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/requests">
      <h1 className="text-h1">{n("requests")}</h1>
      <FilterLinks label={a("filterStatus")} path="/admin/requests" name="status" current={status} options={[["", c("all")], ...states.map((s): [string, string] => [s, t(s)])]} />
      {!data.length ? <Empty icon={<RequestIcon size="lg" />} title={a("emptyList")} body={t("adminEmpty")} /> : (
        <Table label={n("requests")} head={[t("product"), t("category"), t("sentOn"), t("neededBy"), a("status")]}>
          {data.map((r) => <tr key={r.id}><td><Link className="link" href={`/admin/requests/${r.id}`}><bdi>{r.product}</bdi></Link></td><td>{label(r.categories?.names, locale)}</td><td><DateText value={r.created_at} /></td><td>{r.needed_by && <DateText value={r.needed_by} />}</td><td><RequestState status={r.status} /></td></tr>)}
        </Table>
      )}
      <Pager path="/admin/requests" query={status ? { status } : undefined} page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
