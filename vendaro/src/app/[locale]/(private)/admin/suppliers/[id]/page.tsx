import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Answers } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Banner, DateText, Details, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { endPlan, recheck, restore, setPlan, suspend } from "@/lib/admin-actions";
import { loadApplication } from "@/lib/application";
import { isId, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";
import { unitNames } from "@/lib/supplier-page";
import { isoDay, isPast } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/suppliers/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/suppliers", t("suppliers"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/suppliers/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/suppliers/${id}`);
  const data = isId(id) ? await loadApplication("supplier", id) : null;
  if (!data?.state.approved_at) notFound();
  const [t, locale] = await Promise.all([getTranslations("admin"), getLocale()]);
  const supabase = await db();
  const [plan, access] = await Promise.all([supabase.from("supplier_subscriptions").select("status, current_period_end").eq("supplier_id", id).maybeSingle(), supabase.rpc("supplier_visibility", { p_supplier: id })]);
  if (plan.error ?? access.error) throw plan.error ?? access.error;
  // The plan runs to the end of its last day, so the stored moment is the start of the next one.
  const last = plan.data && new Date(new Date(plan.data.current_period_end).getTime() - 1).toISOString(), running = !!plan.data && plan.data.status !== "expired" && !isPast(plan.data.current_period_end);
  const units = Object.fromEntries((await unitNames(locale)).map((u) => [u.value, u.label]));
  const name = pickName(data.texts, locale), { state, checks } = data, approvedAt = data.state.approved_at;
  return (
    <Dashboard area="admin" current="/admin/suppliers">
      <h1 className="text-h1"><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></h1>
      {state.suspended_at && <Banner kind="error" title={t("suspended")}><p>{t.rich("suspendedSince", { date: () => <DateText value={state.suspended_at!} /> })}</p><p className="prose"><bdi>{state.suspended_reason}</bdi></p></Banner>}
      <div className="dash-cols">
        <aside className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          <section className="action-card">
            <div className="row" style={{ justifyContent: "space-between" }}><h2 className="text-h3">{t("planTitle")}</h2>{access.data === "public" ? <Tag kind="success">{t("visible")}</Tag> : <Tag>{t("notVisible")}</Tag>}</div>
            {plan.data ? <Details rows={[[t("planKind"), plan.data.status === "trial" ? t("trial") : plan.data.status === "active" ? t("paid") : t(plan.data.status as "expired")], [t("planUntil"), <DateText key="u" value={last!} />]]} /> : <p className="text-body-sm is-secondary">{t("planNone")}</p>}
            <Form action={setPlan} hidden={{ id }} saved={t("planSaved")}>
              <SelectField name="kind" label={t("planKind")} initial={plan.data?.status === "active" ? "active" : "trial"} options={[{ value: "trial", label: t("trial") }, { value: "active", label: t("paid") }]} />
              <Field name="until" type="date" label={t("planUntil")} help={t("planHelp")} initial={isoDay(30)} />
              <Submit block kind="secondary">{t("planSave")}</Submit>
            </Form>
            {running && <FormDialog action={endPlan} hidden={{ id }} open={t("planEnd")} title={t("planEndTitle")} body={t("planEndBody")} keep={t("keepPlan")} confirm={t("planEnd")} />}
          </section>
          <section className="action-card">
            <h2 className="text-h3">{t("recheckTitle")}</h2>
            <Details rows={[[t("approvedOn"), <DateText key="a" value={approvedAt} />], [t("lastChecked"), checks.last_checked_on && <DateText value={checks.last_checked_on} />], [t("recheckOn"), state.recheck_on ? <DateText value={state.recheck_on} /> : t("notSet")]]} />
            <Form action={recheck} hidden={{ id }} saved={t("recheckSaved")}>
              <Field name="checkedOn" type="date" label={t("checkDate")} initial={isoDay()} />
              <Field name="recheckOn" type="date" label={t("recheckOn")} help={t("recheckHelp")} />
              <Submit block>{t("recheckButton")}</Submit>
            </Form>
          </section>
          <div className="row"><Link className="btn btn--secondary" href={`/admin/applications/${data.application.id}`}>{t("application")}</Link></div>
          {state.suspended_at
            ? <Form action={restore} hidden={{ id }}><Submit kind="secondary">{t("restore")}</Submit></Form>
            : <FormDialog action={suspend} hidden={{ id }} open={t("suspend")} title={t("suspendTitle")} body={t("suspendBody")} keep={t("keepActive")} confirm={t("suspend")}><TextArea name="reason" label={t("why")} maxLength={1000} /></FormDialog>}
        </aside>
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}><Answers data={data} units={units} /></div>
      </div>
    </Dashboard>
  );
}
