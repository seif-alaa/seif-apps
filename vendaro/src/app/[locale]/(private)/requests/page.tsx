import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { RequestIcon } from "@/components/icons";
import { Pager, paging } from "@/components/list";
import { RefreshOnNews } from "@/components/live";
import { RequestState } from "@/components/requests";
import { Shell } from "@/components/shell";
import { DateText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/requests">): Promise<Metadata> {
  const t = await getTranslations("requests");
  return pageMeta((await params).locale as Locale, "/requests", t("title"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/requests">) {
  const session = await requireSession("buyer", "/requests"), { page, from, to } = paging((await searchParams).page), supabase = await db();
  const [t, list] = await Promise.all([getTranslations("requests"), supabase.from("sourcing_requests").select("id, product, status, created_at", { count: "exact" }).eq("buyer_id", session.id).order("created_at", { ascending: false }).order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const items = list.data ?? [];
  return (
    <Shell tab="none">
      <RefreshOnNews />
      <div className="page listing limit-page">
        <div className="results-head"><h1 className="text-h1">{t("title")}</h1>{items.length > 0 && <Link className="btn btn--primary" href="/requests/new">{t("new")}</Link>}</div>
        {!items.length ? <Empty icon={<RequestIcon size="lg" />} title={t("empty")} body={t("emptyBody")}><Link className="btn btn--primary" href="/requests/new">{t("tellUs")}</Link></Empty> : (
          <ul className="lines panel">{items.map((r) => <li key={r.id}><span className="cut"><Link className="link" href={`/requests/${r.id}`}><bdi>{r.product}</bdi></Link><br /><span className="text-caption is-muted"><DateText value={r.created_at} /></span></span><RequestState status={r.status} /></li>)}</ul>
        )}
        <Pager path="/requests" page={page} total={list.count ?? 0} />
      </div>
    </Shell>
  );
}
