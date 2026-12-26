import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { LegalPage } from "@/components/legal-page";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";

// Draft text: kept out of search engines until the final version exists.
export async function generateMetadata({ params }: PageProps<"/[locale]/privacy">): Promise<Metadata> {
  const t = await getTranslations("legal");
  return pageMeta((await params).locale as Locale, "/privacy", t("privacyTitle"), false);
}
export default function Page() { return <LegalPage kind="privacy" />; }
