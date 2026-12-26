import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { SignInPage } from "@/components/auth-pages";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/sign-in">): Promise<Metadata> {
  const t = await getTranslations("auth");
  return pageMeta((await params).locale as Locale, "/supplier/sign-in", t("supplierSignInTitle"), true);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/supplier/sign-in">) {
  const { next } = await searchParams;
  return <SignInPage portal="supplier" next={typeof next === "string" ? next : undefined} />;
}
