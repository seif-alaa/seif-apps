import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Field, Form, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { createCompany } from "@/lib/actions";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/start">): Promise<Metadata> {
  const t = await getTranslations("supplier");
  return pageMeta((await params).locale as Locale, "/supplier/start", t("startTitle"), false);
}
export default async function Page() {
  const session = await requireSession("supplier", "/supplier/start");
  if (session.membership) return redirect({ href: "/supplier", locale: await getLocale() });
  const t = await getTranslations("supplier");
  return (
    <Shell footer={false}>
      <div className="narrow">
        <div className="stack"><h1 className="text-h1">{t("startTitle")}</h1><p className="is-secondary">{t("startBody")}</p></div>
        <Form action={createCompany}>
          <Field name="company" label={t("company")} help={t("companyHelp")} rule="company" autoComplete="organization" maxLength={120} required />
          <Submit block>{t("startButton")}</Submit>
        </Form>
      </div>
    </Shell>
  );
}
