import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Answers } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Payments, PlanTag, PlanUntil } from "@/components/plan";
import { Banner, DateText, Details, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { confirmPayment, endPlan, recheck, recordPayment, refusePayment, restore, setPlan, suspend } from "@/lib/admin-actions";
import { loadApplication } from "@/lib/application";
import { priceText } from "@/lib/format";
import { isId, label, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { lastDay, loadPayments, loadPlan } from "@/lib/plans";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";
import { unitNames } from "@/lib/supplier-page";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/suppliers/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/suppliers", t("suppliers"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/suppliers/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/suppliers/${id}`);
  const data = isId(id) ? await loadApplication("supplier", id) : null;
  if (!data?.state.approved_at) notFound();
  const [t, p, c, locale] = await Promise.all([getTranslations("admin"), getTranslations("plan"), getTranslations("common"), getLocale()]);
  const supabase = await db();
  const [plan, payments, access, currencies] = await Promise.all([loadPlan(id), loadPayments(id), supabase.rpc("supplier_visibility", { p_supplier: id }), supabase.from("currencies").select("code, names").eq("is_active", true).order("code")]);
  if (access.error ?? currencies.error) throw access.error ?? currencies.error;
  const claim = payments.find((x) => x.status === "claimed");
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
            <div className="row"><PlanTag status={plan.status} /></div>
            {plan.status === "none" ? <p className="text-body-sm is-secondary">{t("planNone")}</p> : plan.status === "payment_failed" ? <p className="text-body-sm">{p.rich("failedBody", { date: () => <DateText value={lastDay(plan.graceUntil!)} /> })}</p> : <PlanUntil plan={plan} />}
            {claim && (
              <div className="stack">
                <h3 className="text-label">{t("claimTitle")}</h3>
                <Details rows={[[t("amount"), <span key="a" className="num" dir="ltr">{priceText(claim.amount, null, claim.currency_code)}</span>], [p("date"), <DateText key="d" value={claim.created_at} />], [p("reference"), claim.reference && <bdi>{claim.reference}</bdi>]]} />
                <p className="text-body-sm is-secondary">{t("claimBody")}</p>
                <Form action={confirmPayment} hidden={{ id: claim.id }}><Submit block kind="secondary">{t("confirmPayment")}</Submit></Form>
                <FormDialog action={refusePayment} hidden={{ id: claim.id }} open={t("refusePayment")} title={t("refuseTitle")} body={t("refuseBody")} keep={c("cancel")} confirm={t("refusePayment")}><TextArea name="reason" label={t("why")} maxLength={1000} /></FormDialog>
              </div>
            )}
            {!plan.online && !claim && (
              <FormDialog kind="primary" action={recordPayment} hidden={{ id }} open={t("recordPayment")} title={t("recordPayment")} body={t("recordBody")} keep={c("cancel")} confirm={t("confirmPayment")}>
                <div className="pair"><Field name="months" label={t("months")} inputMode="numeric" initial="1" /><Field name="amount" label={t("amount")} inputMode="decimal" initial={plan.newPrice ? String(plan.newPrice) : ""} /></div>
                <SelectField name="currency" label={t("currency")} initial={plan.newCurrency} options={currencies.data!.map((x) => ({ value: x.code, label: label(x.names, locale) }))} />
                <Field name="reference" label={p("reference")} help={p("referenceHelp")} maxLength={120} autoComplete="off" />
              </FormDialog>
            )}
            {!plan.online && (
              <FormDialog kind="primary" action={setPlan} hidden={{ id }} open={t("planChange")} title={t("planChange")} body={t("planChangeBody")} keep={c("cancel")} confirm={t("planSave")}>
                <SelectField name="kind" label={t("planKind")} initial={plan.status === "active" ? "active" : "trial"} options={[{ value: "trial", label: p("trial") }, { value: "active", label: t("paid") }]} />
                <Field name="until" type="date" label={t("planUntil")} help={t("planHelp")} initial={isoDay(30)} />
              </FormDialog>
            )}
            {plan.status !== "none" && plan.status !== "expired" && <FormDialog action={endPlan} hidden={{ id }} open={t("planEnd")} title={t("planEndTitle")} body={t("planEndBody")} keep={t("keepPlan")} confirm={t("planEnd")} />}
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
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}><Answers data={data} units={units} /><Payments items={payments} /></div>
      </div>
    </Dashboard>
  );
}
