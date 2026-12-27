import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Answers, Progress } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Banner, DateText, DateTimeText, Details } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { addNote, approve, askSupplier, invite, passCheck, reject } from "@/lib/admin-actions";
import { loadApplication } from "@/lib/application";
import { isId, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { unitNames } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/applications/[id]">): Promise<Metadata> {
  const t = await getTranslations("admin");
  return pageMeta((await params).locale as Locale, "/admin/applications", t("application"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/applications/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/applications/${id}`);
  const data = isId(id) ? await loadApplication("application", id) : null;
  if (!data) notFound();
  const [t, i, e, c, locale] = await Promise.all([getTranslations("admin"), getTranslations("interview"), getTranslations("events"), getTranslations("common"), getLocale()]);
  const [units, notes] = await Promise.all([unitNames(locale), (await db()).from("application_notes").select("*").eq("application_id", id).order("created_at", { ascending: false })]);
  if (notes.error) throw notes.error;
  const { application: a, interview, checks, openRequest } = data;
  const name = pickName(data.texts, locale), hidden = { id };
  const open = ["applied", "interview", "quality_check"].includes(a.status);
  const check = (kind: "interview" | "quality") => (
    <Form action={passCheck} hidden={{ id, check: kind }} key={kind}>
      <Field name="checkedOn" type="date" label={t("checkDate")} initial={isoDay()} />
      <TextArea name="note" label={t("checkNote")} help={t("notesHelp")} maxLength={4000} />
      <Submit block>{kind === "interview" ? t("passInterview") : t("passQuality")}</Submit>
    </Form>
  );
  return (
    <Dashboard area="admin" current="/admin/applications">
      <h1 className="text-h1"><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></h1>
      <Progress data={data} dates />
      {a.status === "rejected" && <Banner kind="error" title={t("rejected")}><p className="prose"><bdi>{a.rejection_reason}</bdi></p><p>{t("reapplyOn")}{": "}<DateText value={a.reapply_on!} /></p></Banner>}
      <div className="dash-cols">
        <aside className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          {open && (
            <section className="action-card">
              <h2 className="text-h3">{t("nextStep")}</h2>
              {openRequest && <Banner kind="warning">{t("waitingSupplier")}</Banner>}
              {a.status === "applied" && <><p>{t("inviteBody")}</p><Form action={invite} hidden={hidden}><Submit block>{t("invite")}</Submit></Form></>}
              {a.status === "interview" && <>
                {interview ? <Details rows={[[i("when"), <DateTimeText key="when" value={interview.starts_at} />], [i("how"), i(interview.method as "call")], [i("where"), <bdi key="where">{interview.place}</bdi>]]} /> : <p>{t("notBooked")}</p>}
                {!interview && <p><Link className="link" href="/admin/interviews">{t("openTimes")}</Link></p>}
                {!openRequest && check("interview")}
              </>}
              {a.status === "quality_check" && !openRequest && (checks.quality_passed_on
                ? <><p>{t("approveBody")}</p><Form action={approve} hidden={hidden}><Field name="recheckOn" type="date" label={t("recheckOn")} help={t("recheckHelp")} /><Submit block>{t("approve")}</Submit></Form></>
                : check("quality"))}
            </section>
          )}
          {open && !openRequest && (
            <section className="action-card">
              <h2 className="text-h3">{t("ask")}</h2>
              <Form action={askSupplier} hidden={hidden}><TextArea name="message" label={t("askLabel")} help={t("askHelp")} maxLength={2000} /><Submit kind="secondary">{t("askButton")}</Submit></Form>
            </section>
          )}
          {open && (
            <FormDialog action={reject} hidden={hidden} open={t("reject")} title={t("rejectTitle")} body={t("rejectBody")} keep={t("keepReviewing")} confirm={t("reject")}>
              <TextArea name="reason" label={t("why")} maxLength={2000} />
              <Field name="reapplyOn" type="date" label={t("reapplyOn")} initial={isoDay(30)} />
            </FormDialog>
          )}
          {a.status === "approved" && <div className="row"><Link className="btn btn--secondary" href={`/admin/suppliers/${data.supplierId}`}>{t("openSupplier")}</Link></div>}
          {a.status === "draft" && <Banner kind="info">{t("draft")}</Banner>}
          <p className="is-muted text-body-sm">{c("cairoTime")}</p>
        </aside>
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          <Answers data={data} units={Object.fromEntries(units.map((u) => [u.value, u.label]))} />
          {data.requests.length > 0 && (
            <section className="panel">
              <div className="panel-head"><h2 className="text-h3">{t("requests")}</h2></div>
              <ul className="lines">{data.requests.map((r) => (
                <li key={r.id}><div className="stack" style={{ "--gap": "var(--space-1)" } as React.CSSProperties}>
                  <p className="prose">{t("asked", { message: r.message })}{" "}<span className="is-muted text-body-sm"><DateText value={r.created_at} /></span></p>
                  {r.answered_at && a.status !== "rejected" && <p className="prose">{r.answer ? t("answered", { answer: r.answer }) : t("answeredEmpty")}{" "}<span className="is-muted text-body-sm"><DateText value={r.answered_at} /></span></p>}
                </div></li>))}
              </ul>
            </section>
          )}
          <section className="panel">
            <div className="panel-head"><h2 className="text-h3">{t("notes")}</h2></div>
            <div className="panel-body">
              <p className="is-secondary text-body-sm">{t("notesHelp")}</p>
              <Form action={addNote} hidden={hidden} saved={t("noteSaved")}><TextArea name="note" label={t("note")} maxLength={4000} /><Submit kind="secondary">{t("addNote")}</Submit></Form>
            </div>
            <ul className="lines">{notes.data.map((n) => (
              <li key={n.id}><div className="stack" style={{ "--gap": "var(--space-1)" } as React.CSSProperties}>
                <span className="text-label">{n.kind === "general" ? t("general") : n.kind === "interview" ? t("interview") : t("quality")}{" "}<span className="is-muted"><DateText value={n.checked_on ?? n.created_at} /></span></span>
                <p className="prose"><bdi>{n.body}</bdi></p>
              </div></li>))}
            </ul>
          </section>
          <section className="panel">
            <div className="panel-head"><h2 className="text-h3">{t("history")}</h2></div>
            <ul className="lines">{data.events.map((x) => <li key={x.id}><span>{e(x.kind as "submitted")}</span><span className="is-muted text-body-sm"><DateTimeText value={x.created_at} /></span></li>)}</ul>
          </section>
        </div>
      </div>
    </Dashboard>
  );
}
