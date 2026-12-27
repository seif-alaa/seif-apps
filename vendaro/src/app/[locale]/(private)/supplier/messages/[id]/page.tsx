import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { loadThread, ThreadPage } from "@/components/conversations";
import { Dashboard } from "@/components/dashboard";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/messages/[id]">): Promise<Metadata> {
  const t = await getTranslations("messages");
  return pageMeta((await params).locale as Locale, "/supplier/messages", t("title"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/supplier/messages/[id]">) {
  const { id } = await params;
  await requireSupplier(`/supplier/messages/${id}`);
  const thread = await loadThread(id, "supplier", null);
  return <Dashboard area="supplier" current="/supplier/messages"><ThreadPage {...thread} /></Dashboard>;
}
