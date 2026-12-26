import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignUpPage } from "@/components/auth-pages";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/sign-up">): Promise<Metadata> {
  const t = await getTranslations("auth");
  return pageMeta((await params).locale as Locale, "/sign-up", t("signUpTitle"), true);
}
export default function Page() { return <SignUpPage portal="buyer" />; }
