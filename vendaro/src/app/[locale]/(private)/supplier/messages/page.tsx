import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ConversationList } from "@/components/conversations";
import { Dashboard } from "@/components/dashboard";
import { RefreshOnNews } from "@/components/live";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/messages">): Promise<Metadata> {
  const t = await getTranslations("messages");
  return pageMeta((await params).locale as Locale, "/supplier/messages", t("title"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/supplier/messages">) {
  await requireSupplier("/supplier/messages");
  const [t, { page }] = await Promise.all([getTranslations("messages"), searchParams]);
  return <Dashboard area="supplier" current="/supplier/messages"><RefreshOnNews /><h1 className="text-h1">{t("title")}</h1><ConversationList side="supplier" page={page} /></Dashboard>;
}
