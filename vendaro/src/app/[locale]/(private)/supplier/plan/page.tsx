import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, Submit } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { RefreshOnNews } from "@/components/live";
import { Payments, PlanCard } from "@/components/plan";
import { Banner, DateText } from "@/components/ui";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { priceText } from "@/lib/format";
import { pageMeta } from "@/lib/page-meta";
import { currentProvider } from "@/lib/payments";
import { claimPaid, managePayment, payOnline, setRenewal } from "@/lib/plan-actions";
import { lastDay, loadPayments, loadPlan, running } from "@/lib/plans";
import { requireSupplier } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/plan">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/supplier/plan", t("plan"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/supplier/plan">) {
  const { membership } = await requireSupplier("/supplier/plan"), locale = await getLocale();
  if (membership.role !== "owner") return redirect({ href: "/supplier", locale });
  const [t, n, plan, payments, query] = await Promise.all([getTranslations("plan"), getTranslations("nav"), loadPlan(membership.supplier_id), loadPayments(membership.supplier_id), searchParams]);
  const online = !!currentProvider(), other = locale === "ar" ? "en" : "ar", how = plan.instructions[locale as Locale] ?? plan.instructions[other];
  const canPay = plan.approved && !plan.suspended && !!plan.newPrice, offline = canPay && !plan.online && !!how;
  const after = running(plan) && !plan.online && <p className="text-body-sm is-secondary">{t.rich("startAfter", { date: () => <DateText value={lastDay(plan.until!)} /> })}</p>;
  return (
    <Dashboard area="supplier" current="/supplier/plan">
      <h1 className="text-h1">{n("plan")}</h1>
      <RefreshOnNews />
      {plan.suspended && <Banner kind="error">{t("suspended")}</Banner>}
      {query.back === "1" && !plan.online && canPay && <Banner kind="info">{t("back")}</Banner>}
      {plan.claimed && <Banner kind="info">{t("claimed")}</Banner>}
      <div className="stack limit" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
        <PlanCard plan={plan}>
          {!plan.approved && <>{plan.freeDays > 0 && <p className="text-body-sm">{t("freeOffer", { n: plan.freeDays })}</p>}<p className="text-body-sm">{t("notApproved")}</p><button className="btn btn--primary" disabled>{t("start")}</button></>}
          {plan.approved && !plan.suspended && !plan.newPrice && !plan.online && <p className="text-body-sm">{t("noPrice")}</p>}
          {plan.online && plan.newPrice && (plan.newPrice !== plan.price || plan.newCurrency !== plan.currency) && <p className="text-body-sm is-secondary">{t("newPrice", { price: priceText(plan.newPrice, null, plan.newCurrency) })}</p>}
          {plan.online && plan.status === "payment_failed" && <Form action={managePayment}><Submit>{t("updatePayment")}</Submit></Form>}
          {plan.online && plan.status === "cancelled" && !plan.suspended && <Form action={setRenewal} hidden={{ renew: "yes" }}><Submit>{t("resume")}</Submit></Form>}
          {plan.online && plan.status !== "cancelled" && (
            <div className="row">
              {plan.status === "active" && <Form action={managePayment}><Submit kind="secondary">{t("managePayment")}</Submit></Form>}
              <FormDialog action={setRenewal} hidden={{ renew: "no" }} open={t("cancel")} title={t("cancelTitle")} body={plan.status === "payment_failed" ? t("cancelFailedBody") : t("cancelBody")} keep={t("keep")} confirm={t("cancel")} />
            </div>
          )}
          {canPay && !plan.online && !plan.claimed && online && <>{after}<Form action={payOnline}><Submit>{t("start")}</Submit></Form></>}
          {canPay && !plan.online && !online && !how && <p className="text-body-sm">{t("noWay")}</p>}
        </PlanCard>
        {offline && !plan.claimed && (
          <section className="action-card" aria-labelledby="offline">
            <h2 id="offline" className="text-h3">{t("offlineTitle")}</h2>
            <p className="text-body-sm is-secondary">{t("offlineBody")}</p>
            <p className="prose"><bdi lang={plan.instructions[locale as Locale] ? locale : other}>{how}</bdi></p>
            {!online && after}
            <Form action={claimPaid}>
              <Field name="reference" label={t("reference")} help={t("referenceHelp")} maxLength={120} autoComplete="off" />
              <Submit kind={online ? "secondary" : "primary"}>{t("claim")}</Submit>
            </Form>
          </section>
        )}
      </div>
      <Payments items={payments} />
    </Dashboard>
  );
}
