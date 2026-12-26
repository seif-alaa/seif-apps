import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Form, PasswordField, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import type { Locale } from "@/i18n/routing";
import { resetPassword } from "@/lib/actions";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/reset-password">): Promise<Metadata> {
  const t = await getTranslations("auth");
  return pageMeta((await params).locale as Locale, "/reset-password", t("resetTitle"), false);
}
export default async function Page() {
  const t = await getTranslations("auth");
  return (
    <Shell footer={false}>
      <div className="narrow">
        <h1 className="text-h1">{t("resetTitle")}</h1>
        <Form action={resetPassword}><PasswordField isNew replacing /><Submit block>{t("resetButton")}</Submit></Form>
      </div>
    </Shell>
  );
}
