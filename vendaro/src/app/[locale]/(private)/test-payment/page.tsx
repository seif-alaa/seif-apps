import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Form, Submit } from "@/components/form";
import { Header } from "@/components/shell";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { priceText } from "@/lib/format";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { providerNamed } from "@/lib/payments";
import { sendTestEvent } from "@/lib/plan-actions";
import { requireSupplier } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/test-payment">): Promise<Metadata> {
  const t = await getTranslations("testPay");
  return pageMeta((await params).locale as Locale, "/test-payment", t("title"), false);
}
/** The test provider's own page. It does not exist outside this computer. */
export default async function Page({ searchParams }: PageProps<"/[locale]/test-payment">) {
  if (!providerNamed("test")) notFound();
  const { membership } = await requireSupplier("/supplier/plan"), { payment } = await searchParams, supabase = await db(), first = payment !== undefined;
  const [t, locale] = await Promise.all([getTranslations("testPay"), getLocale()]);
  const { data, error } = first
    ? isId(payment) ? await supabase.from("subscription_payments").select("amount, currency_code").eq("id", payment).eq("supplier_id", membership.supplier_id).eq("provider", "test").eq("status", "started").maybeSingle() : { data: null, error: null }
    : await supabase.from("supplier_subscriptions").select("amount:price, currency_code").eq("supplier_id", membership.supplier_id).eq("provider", "test").maybeSingle();
  if (error) throw error;
  if (!data?.amount || !data.currency_code || membership.role !== "owner") notFound();
  const hidden = { payment: first ? String(payment) : undefined, back: `/${locale}/supplier/plan?back=1` };
  const button = (kind: string, text: string, look: "primary" | "secondary" = "secondary") => <Form action={sendTestEvent} hidden={{ ...hidden, kind }}><Submit block kind={look}>{text}</Submit></Form>;
  return (
    <>
      <Header />
      <main id="main" className="narrow">
        <h1 className="text-h1">{t("title")}</h1>
        <Banner kind="warning">{t("warning")}</Banner>
        {first ? (
          <>
            <div><p className="text-body-sm is-secondary">{t("amount")}</p><p className="text-moq num" dir="ltr" style={{ textAlign: locale === "ar" ? "right" : "left" }}>{priceText(data.amount, null, data.currency_code)}</p></div>
            {button("paid", t("pay"), "primary")}{button("failed", t("decline"))}
          </>
        ) : <><p>{t("later")}</p>{button("paid", t("renew"), "primary")}{button("failed", t("fail"))}{button("ended", t("end"))}</>}
        <p><Link className="link" href="/supplier/plan">{first ? t("back") : t("backPlan")}</Link></p>
      </main>
    </>
  );
}
