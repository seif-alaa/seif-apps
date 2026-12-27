import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Progress } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Form, Submit } from "@/components/form";
import { Banner, DateText, DateTimeText, Details } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { loadApplication } from "@/lib/application";
import { pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";
import { startAgain } from "@/lib/supplier-actions";
import { db } from "@/lib/supabase";
import { isoDay, isPast } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/supplier", t("overview"), false);
}
export default async function Page() {
  const { membership, id } = await requireSupplier("/supplier");
  const supabase = await db();
  const [t, p, i, c, nav, g, locale, data, team] = await Promise.all([
    getTranslations("supplier"), getTranslations("application"), getTranslations("interview"), getTranslations("common"), getTranslations("nav"), getTranslations("products"), getLocale(),
    loadApplication("supplier", membership.supplier_id),
    supabase.from("supplier_members").select("user_id, role").eq("supplier_id", membership.supplier_id).order("created_at"),
  ]);
  if (team.error) throw team.error;
  if (!data) throw new Error("This company has no application.");
  const access = data.state.approved_at && !data.state.suspended_at ? await supabase.rpc("supplier_visibility", { p_supplier: membership.supplier_id }) : null;
  if (access?.error) throw access.error;
  const { application: a, state, openRequest, interview } = data;
  const name = pickName(data.texts, locale);
  const owner = membership.role === "owner";
  const cancelled = a.status === "interview" && !interview && data.events.find((e) => e.kind.startsWith("interview_"))?.kind === "interview_cancelled";
  const card = (title: string, body?: React.ReactNode, action?: React.ReactNode) => (
    <section className="action-card limit"><h2 className="text-h3">{title}</h2>{body}{owner && action}</section>
  );
  const link = (href: string, text: string) => <div className="row"><Link className="btn btn--primary" href={href}>{text}</Link></div>;
  return (
    <Dashboard area="supplier" current="/supplier">
      <h1 className="text-h1"><bdi lang={name?.lang}>{name?.text ?? nav("overview")}</bdi></h1>
      {state.suspended_at && <Banner kind="error" title={t("suspendedTitle")}><p>{t("suspendedBody")}</p><p className="prose"><bdi>{state.suspended_reason}</bdi></p></Banner>}
      {access && access.data !== "public" && <Banner kind="warning" title={g("noPlanTitle")}>{g("noPlanBody")}</Banner>}
      <Progress data={data} />
      {openRequest && a.status !== "rejected"
        ? card(t("infoTitle"), <p className="prose"><bdi>{openRequest.message}</bdi></p>, link("/supplier/application", t("infoButton")))
        : a.status === "draft" ? card(t("draftTitle"), <p>{owner ? t("draftBody") : t("staffNote")}</p>, link("/supplier/application", p("continue")))
        : a.status === "applied" ? card(t("appliedTitle"), <p>{t("appliedBody")}</p>)
        : a.status === "interview" && interview ? card(t("bookedTitle"),
          <Details rows={[[i("when"), <><DateTimeText key="when" value={interview.starts_at} />{" "}<span className="is-muted text-body-sm">{c("cairoTime")}</span></>],
            [i("how"), `${i(interview.method as "call")}, ${i("minutes", { n: interview.minutes })}`], [i("where"), <bdi key="where">{interview.place}</bdi>]]} />,
          !isPast(interview.starts_at) && <div className="row"><Link className="btn btn--secondary" href="/supplier/interview">{t("changeTime")}</Link></div>)
        : a.status === "interview" ? card(t("interviewTitle"), <p>{cancelled ? t("interviewCancelled") : t("interviewBody")}</p>, link("/supplier/interview", i("title")))
        : a.status === "quality_check" ? card(t("qualityTitle"), <p>{t("qualityBody")}</p>)
        : a.status === "approved" ? <section className="action-card limit"><h2 className="text-h3">{t("approvedTitle")}</h2><p>{t("approvedBody")}</p>{!state.suspended_at && link("/supplier/products", g("title"))}</section>
        : card(t("rejectedTitle"), <><p className="prose"><bdi>{a.rejection_reason}</bdi></p><p>{t.rich("rejectedAgain", { date: () => <DateText value={a.reapply_on!} /> })}</p></>,
          a.reapply_on! <= isoDay() && <Form action={startAgain}><Submit>{t("reapply")}</Submit></Form>)}
      <section className="panel" aria-labelledby="team">
        <div className="panel-head"><h2 id="team" className="text-h3">{t("teamTitle")}</h2></div>
        <table className="table">
          <thead><tr><th>{t("person")}</th><th>{t("role")}</th></tr></thead>
          <tbody>{team.data!.map((m) => <tr key={m.user_id}><td>{m.user_id === id ? t("you") : t("teamMember")}</td><td>{m.role === "owner" ? t("owner") : t("staff")}</td></tr>)}</tbody>
        </table>
      </section>
    </Dashboard>
  );
}
