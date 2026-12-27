import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getCategories } from "@/lib/catalog";
import { label } from "@/lib/names";
import { saveProduct } from "@/lib/product-actions";
import { unitNames } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";
import { CheckField, CheckGroup, Field, Form, SelectField, TextArea } from "./form";

export type ProductValues = {
  id: string; category_id: string; moq: number | null; moq_unit: string; price_min: number | null; price_max: number | null; currency_code: string | null; lead_time_min_days: number | null; lead_time_max_days: number | null; delivery_min_days: number | null; delivery_max_days: number | null; sample_available: boolean;
  product_texts: { locale: string; name: string | null; description: string | null }[]; product_customisations: { option_code: string }[];
};
const number = { inputMode: "numeric", autoComplete: "off", dir: "ltr" } as const;
/** One form for a new and an existing product. children: the buttons. */
export async function ProductForm({ product: p, unit, children }: { product?: ProductValues; unit?: string; children: ReactNode }) {
  const locale = await getLocale();
  const [t, c, categories, units, options] = await Promise.all([getTranslations("products"), getTranslations("common"), getCategories(locale), unitNames(locale), (await db()).from("customisation_options").select("code, names").order("sort_order")]);
  if (options.error) throw options.error;
  const text = (l: string) => p?.product_texts.find((x) => x.locale === l), n = (v: number | null | undefined) => (v == null ? "" : String(v));
  return (
    <Form action={saveProduct} hidden={{ id: p?.id }} saved={c("saved")}>
      <Field name="nameEn" label={t("nameEn")} help={t("nameHelp")} maxLength={160} initial={text("en")?.name ?? ""} />
      <Field name="nameAr" label={t("nameAr")} maxLength={160} initial={text("ar")?.name ?? ""} />
      <SelectField name="category" label={t("category")} placeholder={c("choose")} initial={p?.category_id ?? ""} options={categories.filter((x) => x.leaf || x.id === p?.category_id).map((x) => ({ value: x.id, label: x.name }))} />
      <div className="pair">
        <Field name="moq" label={t("moq")} help={t("moqHelp")} {...number} initial={n(p?.moq)} />
        <SelectField name="unit" label={t("unit")} initial={p?.moq_unit ?? unit ?? "piece"} options={units} />
      </div>
      <fieldset className="group">
        <legend className="text-label">{t("priceTitle")}</legend>
        <p className="text-body-sm is-secondary">{t("priceHelp")}</p>
        <div className="pair">
          <Field name="priceMin" label={t("priceMin")} {...number} inputMode="decimal" initial={n(p?.price_min)} /><Field name="priceMax" label={t("priceMax")} {...number} inputMode="decimal" initial={n(p?.price_max)} />
          <SelectField name="currency" label={t("currency")} initial={p?.currency_code ?? "EGP"} options={["EGP", "USD"].map((v) => ({ value: v, label: v }))} />
        </div>
      </fieldset>
      <fieldset className="group">
        <legend className="text-label">{t("leadTitle")}</legend>
        <p className="text-body-sm is-secondary">{t("leadHelp")}</p>
        <div className="pair"><Field name="leadMin" label={t("priceMin")} {...number} initial={n(p?.lead_time_min_days)} /><Field name="leadMax" label={t("priceMax")} {...number} initial={n(p?.lead_time_max_days)} /></div>
      </fieldset>
      <fieldset className="group">
        <legend className="text-label">{t("deliveryTitle")}</legend>
        <p className="text-body-sm is-secondary">{t("deliveryHelp")}</p>
        <div className="pair"><Field name="deliveryMin" label={t("priceMin")} {...number} initial={n(p?.delivery_min_days)} /><Field name="deliveryMax" label={t("priceMax")} {...number} initial={n(p?.delivery_max_days)} /></div>
      </fieldset>
      <TextArea name="descriptionEn" label={t("descriptionEn")} maxLength={6000} initial={text("en")?.description ?? ""} />
      <TextArea name="descriptionAr" label={t("descriptionAr")} maxLength={6000} initial={text("ar")?.description ?? ""} />
      <CheckGroup name="options" legend={t("options")} initial={p?.product_customisations.map((x) => x.option_code) ?? []} options={options.data.map((o) => ({ value: o.code, label: label(o.names, locale) }))} />
      <CheckField name="samples" initial={p?.sample_available}>{t("samples")}</CheckField>
      {children}
    </Form>
  );
}
