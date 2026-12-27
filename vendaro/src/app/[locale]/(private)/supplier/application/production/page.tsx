import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { CheckGroup, Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { saveProduction } from "@/lib/supplier-actions";
import { editableApplication, unitNames } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/application/production">): Promise<Metadata> {
  const t = await getTranslations("application");
  return pageMeta((await params).locale as Locale, "/supplier/application/production", t("production"), false);
}
export default async function Page() {
  const { data, locale } = await editableApplication("/supplier/application/production");
  const [t, c, units, categories] = await Promise.all([getTranslations("application"), getTranslations("common"), unitNames(locale),
    (await db()).from("categories").select("id, parent_id, names").eq("is_active", true).order("sort_order")]);
  if (categories.error) throw categories.error;
  // Only the narrowest categories: "Caps", not "Clothing".
  const leaves = categories.data.filter((x) => !categories.data.some((y) => y.parent_id === x.id)).map((x) => ({ value: x.id, label: label(x.names, locale) }));
  const a = data.application, own = data.track === "own_factory", without = data.track === "without_factory";
  const text = (v: string | number | null | undefined) => String(v ?? "");
  // Answers for the other track are kept, in case the choice changes back.
  const hidden = {
    ...(own ? {} : { factoryAddress: text(data.details?.factory_address), machines: text(a.machines), capacity: text(a.monthly_capacity) }),
    ...(without ? {} : { sourcingMethod: text(a.sourcing_method), makers: text(a.makers) }),
  };
  const number = { inputMode: "numeric", autoComplete: "off", dir: "ltr" } as const;
  return (
    <Dashboard area="supplier" current="/supplier/application">
      <h1 className="text-h1">{t("production")}</h1>
      <Form action={saveProduction} hidden={hidden}>
        <CheckGroup name="categories" legend={t("categories")} initial={data.categories.map((x) => x.id)} options={leaves} />
        <SelectField name="unit" label={t("unit")} initial={a.unit} options={units} />
        <fieldset className="group">
          <legend className="text-label">{t("moqTitle")}</legend>
          <p className="help">{t("moqHelp")}</p>
          <div className="pair">
            <Field name="moqMin" label={t("moqMin")} {...number} initial={text(a.moq_min)} />
            <Field name="moqMax" label={t("moqMax")} {...number} initial={text(a.moq_max)} />
          </div>
        </fieldset>
        <fieldset className="group">
          <legend className="text-label">{t("leadTitle")}</legend>
          <div className="pair">
            <Field name="leadMin" label={t("leadMin")} {...number} initial={text(a.lead_time_min_days)} />
            <Field name="leadMax" label={t("leadMax")} {...number} initial={text(a.lead_time_max_days)} />
          </div>
        </fieldset>
        {!data.track && <Banner kind="info" action={<Link className="link" href="/supplier/application/company">{c("open")}</Link>}>{t("chooseTrack")}</Banner>}
        {own && <>
          <TextArea name="factoryAddress" label={t("factoryAddress")} help={t("factoryAddressHelp")} maxLength={500} initial={text(data.details?.factory_address)} />
          <TextArea name="machines" label={t("machines")} help={t("machinesHelp")} maxLength={2000} initial={text(a.machines)} />
          <Field name="capacity" label={t("capacity")} help={t("capacityHelp")} {...number} initial={text(a.monthly_capacity)} />
        </>}
        {without && <>
          <TextArea name="sourcingMethod" label={t("sourcingMethod")} help={t("sourcingMethodHelp")} maxLength={2000} initial={text(a.sourcing_method)} />
          <TextArea name="makers" label={t("makers")} help={t("makersHelp")} maxLength={2000} initial={text(a.makers)} />
        </>}
        <div className="row"><Submit>{t("saveBack")}</Submit><Link className="btn btn--quiet" href="/supplier/application">{c("cancel")}</Link></div>
      </Form>
    </Dashboard>
  );
}
