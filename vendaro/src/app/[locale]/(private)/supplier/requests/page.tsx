import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { RequestIcon } from "@/components/icons";
import { Pager, paging } from "@/components/list";
import { RefreshOnNews } from "@/components/live";
import { DateText, Empty, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/requests">): Promise<Metadata> {
  const t = await getTranslations("requests");
  return pageMeta((await params).locale as Locale, "/supplier/requests", t("supplierTitle"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/supplier/requests">) {
  const { membership } = await requireSupplier("/supplier/requests"), { page, from, to } = paging((await searchParams).page);
  const [t, list] = await Promise.all([getTranslations("requests"), (await db()).from("sourcing_request_matches").select("matched_at, sourcing_requests(id, product, status, needed_by)", { count: "exact" }).eq("supplier_id", membership.supplier_id).order("matched_at", { ascending: false }).order("request_id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const items = list.data ?? [];
  return (
    <Dashboard area="supplier" current="/supplier/requests">
      <RefreshOnNews />
      <div className="stack"><h1 className="text-h1">{t("supplierTitle")}</h1><p className="is-secondary">{t("supplierIntro")}</p></div>
      {!items.length ? <Empty icon={<RequestIcon size="lg" />} title={t("supplierEmpty")} body={t("supplierEmptyBody")} /> : (
        <ul className="lines panel">{items.map(({ sourcing_requests: r, matched_at }) => (
          <li key={r.id}><span className="cut"><Link className="link" href={`/supplier/requests/${r.id}`}><bdi>{r.product}</bdi></Link><br /><span className="text-caption is-muted">{t("receivedOn")} <DateText value={matched_at} />{r.needed_by && <><br />{t("neededBy")} <DateText value={r.needed_by} /></>}</span></span>{r.status === "closed" && <Tag>{t("closed")}</Tag>}</li>
        ))}</ul>
      )}
      <Pager path="/supplier/requests" page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
