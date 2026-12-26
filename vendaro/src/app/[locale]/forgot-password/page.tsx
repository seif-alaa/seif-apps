import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Field, Form, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { sendReset } from "@/lib/actions";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/forgot-password">): Promise<Metadata> {
  const t = await getTranslations("auth");
  return pageMeta((await params).locale as Locale, "/forgot-password", t("forgotTitle"), false);
}
export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <Shell footer={false}>
      <div className="narrow">
        <div className="stack"><h1 className="text-h1">{t("forgotTitle")}</h1><p className="is-secondary">{t("forgotBody")}</p></div>
        <Form action={sendReset}>
          <Field name="email" type="email" dir="ltr" label={t("email")} placeholder={t("emailPlaceholder")} rule="email" autoComplete="username" required />
          <Submit block>{t("forgotButton")}</Submit>
        </Form>
        <p><Link className="link" href="/sign-in">{t("backToSignIn")}</Link></p>
      </div>
    </Shell>
  );
}
