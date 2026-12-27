import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Table } from "@/components/list";
import { ReplyTime } from "@/components/reply-time";
import { Details } from "@/components/ui";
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
  const [t, n, stages, changes, deletions, rechecks, products, empty, requests, reports, numbers, claims] = await Promise.all([
    getTranslations("admin"), getTranslations("nav"), supabase.from("application_stage_counts").select("status, total"),
    supabase.from("supplier_change_requests").select("id", head).eq("status", "pending"),
    supabase.from("account_deletion_requests").select("id", head).eq("status", "pending"),
    supabase.from("supplier_state").select("supplier_id", head).not("approved_at", "is", null).lte("recheck_on", isoDay()),
    supabase.from("products").select("id", head).eq("review", "waiting"), supabase.rpc("searches_without_results", { p_days: 30 }),
    supabase.from("sourcing_requests").select("id", head).eq("status", "open"), supabase.from("conversation_reports").select("id", head).is("closed_at", null), supabase.rpc("admin_message_numbers", { p_days: 30 }),
    supabase.from("subscription_payments").select("id", head).eq("status", "claimed"),
  ]);
  const error = stages.error ?? changes.error ?? deletions.error ?? rechecks.error ?? products.error ?? empty.error ?? requests.error ?? reports.error ?? numbers.error ?? claims.error;
  if (error) throw error;
  const count = (status: string) => stages.data!.find((s) => s.status === status)?.total ?? 0;
  const waiting = [
    [t("newApplications"), count("applied"), "/admin/applications?stage=applied"], [t("productsWaiting"), products.count ?? 0, "/admin/products?status=waiting"], [t("paymentsWaiting"), claims.count ?? 0, "/admin/subscriptions?status=claimed"], [t("reportsWaiting"), reports.count ?? 0, "/admin/reports"], [t("requestsWaiting"), requests.count ?? 0, "/admin/requests?status=open"], [t("changesWaiting"), changes.count ?? 0, "/admin/changes"],
    [t("rechecksDue"), rechecks.count ?? 0, "/admin/suppliers?status=recheck"], [n("accounts"), deletions.count ?? 0, "/admin/accounts"],
  ] as const;
  const talk = numbers.data as { messages: number; conversations: number; answered: number; replyMinutes: number | null }, num = (v: number | string) => <span className="num" dir="ltr">{v}</span>;
  return (
    <Dashboard area="admin" current="/admin">
      <h1 className="text-h1">{t("title")}</h1>
      <section className="panel limit">
        <div className="panel-head"><h2 className="text-h3">{t("waitingTitle")}</h2></div>
        <ul className="lines">{waiting.map(([text, total, href]) => <li key={href}><Link className="link" href={href}>{text}</Link><b className="num">{total}</b></li>)}</ul>
      </section>
      {talk.messages > 0 && (
        <section className="action-card limit"><h2 className="text-h3">{t("talkTitle")}</h2>
          <Details rows={[[t("messagesSent"), num(talk.messages.toLocaleString("en"))], [t("replyRate"), talk.conversations ? <>{num(`${Math.round((talk.answered / talk.conversations) * 100)}%`)} <span className="is-muted text-body-sm">{t("replyRateOf", { answered: talk.answered, all: talk.conversations })}</span></> : null],
            [t("replyTime"), talk.replyMinutes ? <ReplyTime minutes={talk.replyMinutes} /> : null]]} /></section>
      )}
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
