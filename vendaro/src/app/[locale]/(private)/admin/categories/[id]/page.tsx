import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { CheckField, Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import type { Locale } from "@/i18n/routing";
import { saveCategory } from "@/lib/admin-actions";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/categories/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/categories", t("categories"), false);
}
/** id "new" adds one. */
export default async function Page({ params }: PageProps<"/[locale]/admin/categories/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/categories/${id}`);
  const [t, c, p, locale, { data, error }] = await Promise.all([getTranslations("admin"), getTranslations("common"), getTranslations("products"), getLocale(), (await db()).from("categories").select("*").order("sort_order")]);
  if (error) throw error;
  const x = data.find((y) => y.id === id);
  if (!x && id !== "new") notFound();
  return (
    <Dashboard area="admin" current="/admin/categories">
      <h1 className="text-h1">{x ? label(x.names, locale) : t("addCategory")}</h1>
      <Form action={saveCategory} hidden={{ id: x?.id }} saved={c("saved")}>
        <Field name="nameEn" label={t("categoryNameEn")} maxLength={80} initial={label(x?.names, "en")} />
        <Field name="nameAr" label={t("categoryNameAr")} maxLength={80} initial={label(x?.names, "ar")} />
        <Field name="slug" dir="ltr" label={t("slug")} help={t("slugHelp")} maxLength={60} initial={x?.slug ?? ""} />
        <SelectField name="parent" label={t("parent")} placeholder={t("noParent")} initial={x?.parent_id ?? ""} options={data.filter((y) => y.id !== id && !y.parent_id).map((y) => ({ value: y.id, label: label(y.names, locale) }))} />
        <TextArea name="terms" label={t("terms")} help={t("termsHelp")} maxLength={500} initial={x?.search_terms ?? ""} />
        <Field name="order" label={t("order")} inputMode="numeric" initial={String(x?.sort_order ?? 0)} />
        <CheckField name="active" initial={x?.is_active ?? true}>{t("categoryActive")}</CheckField>
        <Submit>{p("save")}</Submit>
      </Form>
    </Dashboard>
  );
}
