import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Form, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { confirmLink } from "@/lib/actions";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/auth/confirm">): Promise<Metadata> {
  const t = await getTranslations("auth");
  // The address holds a one-time code, so it is never passed on.
  return { ...pageMeta((await params).locale as Locale, "/auth/confirm", t("confirmTitle"), false), referrer: "no-referrer" };
}
export default async function Page({ searchParams }: PageProps<"/[locale]/auth/confirm">) {
  const t = await getTranslations("auth");
  const q = await searchParams;
  const recovery = q.type === "recovery";
  return (
    <Shell footer={false}>
      <div className="narrow">
        <h1 className="text-h1">{recovery ? t("recoverTitle") : t("confirmTitle")}</h1>
        <p>{recovery ? t("recoverBody") : t("confirmBody")}</p>
        <Form action={confirmLink} hidden={{ type: recovery ? "recovery" : "email", token_hash: String(q.token_hash ?? ""), portal: q.portal === "supplier" ? "supplier" : "buyer" }}>
          <Submit block>{recovery ? t("recoverButton") : t("confirmButton")}</Submit>
        </Form>
        <p><Link className="link" href={recovery ? "/forgot-password" : "/sign-in"}>{recovery ? t("forgotTitle") : t("backToSignIn")}</Link></p>
      </div>
    </Shell>
  );
}
