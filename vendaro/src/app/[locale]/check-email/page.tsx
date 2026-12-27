import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SavedDrafts } from "@/components/saved-drafts";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";

const back: Record<string, string> = { "sign-up": "/sign-up", "supplier-sign-up": "/supplier/sign-up", "forgot-password": "/forgot-password" };

export async function generateMetadata({ params }: PageProps<"/[locale]/check-email">): Promise<Metadata> {
  const t = await getTranslations("auth");
  return pageMeta((await params).locale as Locale, "/check-email", t("checkTitle"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/check-email">) {
  const t = await getTranslations("auth"), c = await getTranslations("common");
  const { from } = await searchParams;
  return (
    <Shell footer={false}>
      <div className="narrow">
        <h1 className="text-h1">{t("checkTitle")}</h1>
        <p>{t("checkBody")}</p>
        <SavedDrafts />
        <p className="is-secondary">{t("checkAgain")} <Link className="link" href={back[String(from)] ?? "/sign-up"}>{c("tryAgain")}</Link></p>
      </div>
    </Shell>
  );
}
