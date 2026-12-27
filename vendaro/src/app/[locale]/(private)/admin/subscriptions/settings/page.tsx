import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { savePlanSettings } from "@/lib/admin-actions";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/subscriptions/settings">): Promise<Metadata> {
  const t = await getTranslations("admin");
  return pageMeta((await params).locale as Locale, "/admin/subscriptions/settings", t("settings"), false);
}
type Settings = { price: number | null; currency_code: string; free_days: number; grace_days: number; instructions: { en?: string; ar?: string }; is_example: boolean };
export default async function Page() {
  await requireSession("admin", "/admin/subscriptions/settings");
  const supabase = await db();
  const [t, c, n, locale, saved, currencies] = await Promise.all([getTranslations("admin"), getTranslations("common"), getTranslations("nav"), getLocale(), supabase.rpc("admin_plan_settings"), supabase.from("currencies").select("code, names").eq("is_active", true).order("code")]);
  if (saved.error ?? currencies.error) throw saved.error ?? currencies.error;
  const s = saved.data as unknown as Settings;
  return (
    <Dashboard area="admin" current="/admin/subscriptions">
      <Link className="link text-body-sm" href="/admin/subscriptions">{n("subscriptions")}</Link>
      <div className="stack limit"><h1 className="text-h1">{t("settings")}</h1><p className="is-secondary">{t("settingsBody")}</p></div>
      {s.is_example && <Banner kind="warning">{t("isExample")}</Banner>}
      <Form action={savePlanSettings} saved={t("settingsSaved")}>
        <div className="pair">
          <Field name="price" label={t("priceMonth")} help={t("priceHelp")} inputMode="decimal" initial={s.price ? String(s.price) : ""} />
          <SelectField name="currency" label={t("currency")} initial={s.currency_code} options={currencies.data!.map((x) => ({ value: x.code, label: label(x.names, locale) }))} />
          <Field name="freeDays" label={t("freeDays")} help={t("freeDaysHelp")} inputMode="numeric" initial={String(s.free_days)} />
          <Field name="graceDays" label={t("graceDays")} help={t("graceDaysHelp")} inputMode="numeric" initial={String(s.grace_days)} />
        </div>
        <TextArea name="payEn" label={t("payEn")} help={t("payHelp")} maxLength={3000} initial={s.instructions.en ?? ""} />
        <TextArea name="payAr" label={t("payAr")} maxLength={3000} initial={s.instructions.ar ?? ""} />
        <Submit>{c("save")}</Submit>
      </Form>
    </Dashboard>
  );
}
