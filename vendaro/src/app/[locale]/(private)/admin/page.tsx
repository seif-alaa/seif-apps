import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Table } from "@/components/list";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  return pageMeta((await params).locale as Locale, "/admin", undefined, false);
}
export default async function Page() {
  await requireSession("admin", "/admin");
  const supabase = await db();
  const head = { count: "exact", head: true } as const;
  const [t, n, stages, changes, deletions, rechecks, products, empty] = await Promise.all([
    getTranslations("admin"), getTranslations("nav"), supabase.from("application_stage_counts").select("status, total"),
    supabase.from("supplier_change_requests").select("id", head).eq("status", "pending"),
    supabase.from("account_deletion_requests").select("id", head).eq("status", "pending"),
    supabase.from("supplier_state").select("supplier_id", head).not("approved_at", "is", null).lte("recheck_on", isoDay()),
    supabase.from("products").select("id", head).eq("review", "waiting"), supabase.rpc("searches_without_results", { p_days: 30 }),
  ]);
  const error = stages.error ?? changes.error ?? deletions.error ?? rechecks.error ?? products.error ?? empty.error;
  if (error) throw error;
  const count = (status: string) => stages.data!.find((s) => s.status === status)?.total ?? 0;
  const waiting = [
    [t("newApplications"), count("applied"), "/admin/applications?stage=applied"], [t("productsWaiting"), products.count ?? 0, "/admin/products?status=waiting"], [t("changesWaiting"), changes.count ?? 0, "/admin/changes"],
    [t("rechecksDue"), rechecks.count ?? 0, "/admin/suppliers?status=recheck"], [n("accounts"), deletions.count ?? 0, "/admin/accounts"],
  ] as const;
  return (
    <Dashboard area="admin" current="/admin">
      <h1 className="text-h1">{t("title")}</h1>
      <section className="panel limit">
        <div className="panel-head"><h2 className="text-h3">{t("waitingTitle")}</h2></div>
        <ul className="lines">{waiting.map(([text, total, href]) => <li key={href}><Link className="link" href={href}>{text}</Link><b className="num">{total}</b></li>)}</ul>
      </section>
      <section className="stack limit">
        <h2 className="text-h3">{t("stagesTitle")}</h2>
        <Table label={t("stagesTitle")} head={[t("stage"), t("count")]}>
          {(["draft", "applied", "interview", "quality_check", "approved", "rejected"] as const).map((s) => (
            <tr key={s}><td><Link href={`/admin/applications?stage=${s}`}>{t(s)}</Link></td><td>{count(s)}</td></tr>
          ))}
        </Table>
      </section>
      {empty.data!.length > 0 && (
        <section className="stack limit">
          <h2 className="text-h3">{t("noResultSearches")}</h2>
          <Table label={t("noResultSearches")} head={[t("searched"), t("times")]}>{empty.data!.map((r) => <tr key={r.query}><td><bdi>{r.query}</bdi></td><td>{r.times}</td></tr>)}</Table>
        </section>
      )}
    </Dashboard>
  );
}
