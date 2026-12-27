import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { PlanIcon } from "@/components/icons";
import { FilterLinks, Pager, pageSize, paging, Table } from "@/components/list";
import { PlanTag } from "@/components/plan";
import { Banner, DateText, Empty, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { lastDay, type PlanStatus, planStatuses } from "@/lib/plans";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/subscriptions">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/subscriptions", t("subscriptions"), false);
}
type List = { total: number; items: { supplierId: string; supplier: string | null; status: PlanStatus; until: string | null; online: boolean; claimed: boolean }[] };
const path = "/admin/subscriptions";
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/subscriptions">) {
  await requireSession("admin", path);
  const query = await searchParams, options = ["claimed", ...planStatuses] as const, status = options.find((s) => s === query.status) ?? "", { page, from } = paging(query.page), locale = await getLocale(), supabase = await db();
  const [t, n, c, p, list, offer] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("common"), getTranslations("plan"),
    supabase.rpc("admin_subscriptions", { p_locale: locale, p_status: status || undefined, p_limit: pageSize, p_offset: from }), supabase.from("plan_settings").select("price").single()]);
  if (list.error ?? offer.error) throw list.error ?? offer.error;
  const { total, items } = list.data as unknown as List;
  return (
    <Dashboard area="admin" current={path}>
      <div className="results-head"><h1 className="text-h1">{n("subscriptions")}</h1><Link className="btn btn--secondary" href={`${path}/settings`}>{t("settings")}</Link></div>
      {!offer.data!.price && <Banner kind="warning" action={<Link className="link" href={`${path}/settings`}>{t("settings")}</Link>}>{t("noPrice")}</Banner>}
      <FilterLinks label={t("filterStatus")} path={path} name="status" current={status} options={[["", c("all")], ["claimed", t("paymentsWaiting")], ...planStatuses.map((s): [string, string] => [s, p(s)])]} />
      {!items.length ? <Empty icon={<PlanIcon size="lg" />} title={t("emptyList")} body={t("emptySubscriptions")} /> : (
        <Table label={n("subscriptions")} head={[t("company"), t("status"), t("planUntil"), p("how"), p("payments")]}>
          {items.map((s) => (
            <tr key={s.supplierId}><td><Link className="link" href={`/admin/suppliers/${s.supplierId}`}><bdi>{s.supplier ?? t("noName")}</bdi></Link></td><td><PlanTag status={s.status} /></td>
              <td>{s.until && <DateText value={lastDay(s.until)} />}</td><td>{s.online ? p("online") : s.status === "active" ? p("offline") : null}</td><td>{s.claimed && <Tag kind="warning">{p("pay_claimed")}</Tag>}</td></tr>
          ))}
        </Table>
      )}
      <Pager path={path} query={status ? { status } : undefined} page={page} total={total} />
    </Dashboard>
  );
}
