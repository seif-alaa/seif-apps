import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, SelectField, Submit } from "@/components/form";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { saveCompany } from "@/lib/supplier-actions";
import { editableApplication } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/application/company">): Promise<Metadata> {
  const t = await getTranslations("application");
  return pageMeta((await params).locale as Locale, "/supplier/application/company", t("company"), false);
}
export default async function Page() {
  const { data, locale } = await editableApplication("/supplier/application/company");
  const [t, c, tr, cities] = await Promise.all([getTranslations("application"), getTranslations("common"), getTranslations("track"), (await db()).from("cities").select("id, names").eq("is_active", true)]);
  if (cities.error) throw cities.error;
  const name = (l: string) => data.texts.find((x) => x.locale === l)?.display_name ?? "";
  const d = data.details;
  const options = cities.data.map((x) => ({ value: x.id, label: label(x.names, locale) })).sort((x, y) => x.label.localeCompare(y.label, locale));
  return (
    <Dashboard area="supplier" current="/supplier/application">
      <h1 className="text-h1">{t("company")}</h1>
      <Form action={saveCompany}>
        <Field name="nameEn" lang="en" dir="ltr" label={t("nameEn")} help={t("nameHelp")} maxLength={120} initial={name("en")} />
        <Field name="nameAr" lang="ar" dir="rtl" label={t("nameAr")} maxLength={120} initial={name("ar")} />
        <Field name="legalName" label={t("legalName")} help={t("legalNameHelp")} maxLength={200} initial={d?.legal_name ?? ""} />
        <SelectField name="track" label={t("track")} placeholder={c("choose")} initial={data.track ?? ""} options={(["own_factory", "without_factory"] as const).map((v) => ({ value: v, label: tr(v) }))} />
        <SelectField name="city" label={t("city")} placeholder={c("choose")} initial={data.city?.id ?? ""} options={options} />
        <div><h2 className="text-h3">{t("contactTitle")}</h2><p className="is-secondary text-body-sm">{t("contactHelp")}</p></div>
        <Field name="contactName" label={t("contactName")} autoComplete="name" maxLength={80} initial={d?.contact_name ?? ""} />
        <Field name="contactEmail" type="email" dir="ltr" label={t("contactEmail")} autoComplete="email" rule="email" initial={d?.contact_email ?? ""} />
        <Field name="contactPhone" type="tel" dir="ltr" label={t("contactPhone")} autoComplete="tel" initial={d?.contact_phone ?? ""} />
        <div className="row"><Submit>{t("saveBack")}</Submit><Link className="btn btn--quiet" href="/supplier/application">{c("cancel")}</Link></div>
      </Form>
    </Dashboard>
  );
}
