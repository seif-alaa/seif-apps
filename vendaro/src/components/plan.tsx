import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { priceText } from "@/lib/format";
import { lastDay, type Payment, type Plan, type PlanStatus } from "@/lib/plans";
import { CheckIcon } from "./icons";
import { Table } from "./list";
import { Banner, DateText, Tag } from "./ui";

const kinds = { trial: "success", active: "success", payment_failed: "error", cancelled: "warning", expired: undefined, none: undefined } as const;
export function PlanTag({ status }: { status: PlanStatus }) {
  const t = useTranslations("plan");
  return <Tag kind={kinds[status]}>{t(status)}</Tag>;
}
/** When it renews or ends, in one sentence. Dates only, never a countdown. */
export function PlanUntil({ plan }: { plan: Plan }) {
  const t = useTranslations("plan");
  if (!plan.until || plan.status === "none" || plan.status === "payment_failed") return null;
  const date = () => <DateText value={lastDay(plan.until!)} />;
  return <p className="text-body-sm">{t.rich(plan.status === "active" && plan.online ? "until_online" : `until_${plan.status}`, { date })}</p>;
}
/** The designed plan card. short: for the overview, where the subscription page has the rest. */
export function PlanCard({ plan, short, children }: { plan: Plan; short?: boolean; children?: ReactNode }) {
  const t = useTranslations("plan"), on = plan.status !== "none" && plan.status !== "expired";
  return (
    <section className={on && plan.status !== "payment_failed" && !short ? "plan plan--current" : "plan"} aria-labelledby="plan">
      <div className="row" style={{ justifyContent: "space-between" }}><h2 id="plan" className="text-h3">{t("name")}</h2>{plan.approved && <PlanTag status={plan.status} />}</div>
      {plan.price ? <div className="plan-price"><span className="text-moq num" dir="ltr">{priceText(plan.price, null, plan.currency)}</span><span className="text-body-sm is-muted">{t("perMonth")}</span></div> : null}
      {!short && <ul className="ticks">{(["tick1", "tick2", "tick3"] as const).map((k) => <li key={k}><CheckIcon size="sm" />{t(k)}</li>)}</ul>}
      {plan.status === "payment_failed" && plan.graceUntil && <Banner kind="error" title={t("failedTitle")}>{" "}{t.rich("failedBody", { date: () => <DateText value={lastDay(plan.graceUntil!)} /> })}</Banner>}
      <PlanUntil plan={plan} />
      {children}
      {!short && <p className="text-caption is-muted">{t("rule")}</p>}
    </section>
  );
}
/** For approved companies whose plan is over. Only the owner sees the subscription page. */
export function NoPlan({ owner }: { owner: boolean }) {
  const g = useTranslations("products"), t = useTranslations("plan");
  return <Banner kind="warning" title={g("noPlanTitle")} action={owner && <Link className="link" href="/supplier/plan">{t("goTo")}</Link>}>{g("noPlanBody")}</Banner>;
}
const states = { started: undefined, claimed: "warning", paid: "success", failed: "error", refused: "error" } as const;
export function Payments({ items }: { items: Payment[] }) {
  const t = useTranslations("plan");
  return (
    <section className="stack">
      <h2 className="text-h3">{t("payments")}</h2>
      {!items.length ? <p className="is-secondary">{t("noPayments")}</p> : (
        <Table label={t("payments")} head={[t("date"), t("amount"), t("status"), t("covers"), t("how"), t("detail")]}>
          {items.map((p) => (
            <tr key={p.id}><td><DateText value={p.created_at} /></td><td><span className="num" dir="ltr">{priceText(p.amount, null, p.currency_code)}</span></td>
              <td><Tag kind={states[p.status as "paid"]}>{t(`pay_${p.status as "paid"}`)}</Tag></td><td>{p.covers_until && <DateText value={lastDay(p.covers_until)} />}</td>
              <td>{p.provider ? t("online") : t("offline")}</td><td className="prose" style={{ minWidth: 180 }}>{p.reference && <bdi>{p.reference}</bdi>}{p.reference && p.note && <br />}{p.note && <bdi>{p.note}</bdi>}</td></tr>
          ))}
        </Table>
      )}
    </section>
  );
}
