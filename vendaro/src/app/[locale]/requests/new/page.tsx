import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Field, Form, SelectField, Submit, TextArea } from "@/components/form";
import { Shell } from "@/components/shell";
import { Banner } from "@/components/ui";
import type { Locale } from "@/i18n/routing";
import { getCategories } from "@/lib/catalog";
import { readDrafts } from "@/lib/drafts";
import { createRequest } from "@/lib/message-actions";
import { pageMeta } from "@/lib/page-meta";
import { getSession } from "@/lib/session";
import { unitNames } from "@/lib/supplier-page";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/requests/new">): Promise<Metadata> {
  const t = await getTranslations("requests");
  return pageMeta((await params).locale as Locale, "/requests/new", t("tellUs"), true);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/requests/new">) {
  const { locale } = await params, q = await searchParams;
  const [t, c, e, session, categories, units, drafts] = await Promise.all([getTranslations("requests"), getTranslations("common"), getTranslations("errors"), getSession(), getCategories(locale), unitNames(locale), readDrafts().catch(() => [])]);
  const kept = drafts.find((d) => d.kind === "request"), v = (kept?.kind === "request" ? kept.data : {}) as Record<string, string | undefined>, one = (x: unknown) => (typeof x === "string" ? x.slice(0, 200) : "");
  return (
    <Shell tab="none">
      <div className="page"><div className="settings">
        <div className="stack"><h1 className="text-h1">{t("tellUs")}</h1><p className="is-secondary">{t("intro")}</p></div>
        {q.problem && <Banner kind="error">{q.problem === "tooManyRequests" ? e("tooManyRequests") : e("unknown")}</Banner>}
        <Form action={createRequest}>
          <Field name="product" label={t("product")} help={t("productHelp")} rule="requestProduct" maxLength={200} required initial={v.product ?? one(q.q)} />
          <div className="pair"><Field name="quantity" label={t("quantity")} inputMode="numeric" initial={v.quantity ?? ""} /><SelectField name="unit" label={t("unit")} initial={v.unit ?? "piece"} options={units} /></div>
          <div className="pair"><Field name="budget" label={t("budget")} help={t("budgetHelp")} inputMode="decimal" initial={v.budget ?? ""} /><SelectField name="currency" label={t("currency")} initial={v.currency ?? "EGP"} options={["EGP", "USD"].map((x) => ({ value: x, label: x }))} /></div>
          <Field name="neededBy" type="date" label={t("neededBy")} help={c("optional")} rule="dateFuture" min={isoDay()} initial={v.neededBy ?? ""} />
          <SelectField name="category" label={t("category")} help={c("optional")} placeholder={c("choose")} initial={v.category ?? categories.find((x) => x.slug === q.category)?.id ?? ""} options={categories.map((x) => ({ value: x.id, label: x.name }))} />
          <TextArea name="details" label={t("details")} help={t("detailsHelp")} maxLength={4000} initial={v.details ?? ""} />
          <p className="text-body-sm is-secondary">{t("privacy")} {session ? t("filesNext") : t("signInNext")}</p>
          <Submit>{session ? t("send") : t("signInSend")}</Submit>
        </Form>
      </div></div>
    </Shell>
  );
}
