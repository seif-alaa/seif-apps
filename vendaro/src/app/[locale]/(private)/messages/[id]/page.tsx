import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { loadThread, ThreadPage } from "@/components/conversations";
import { Shell } from "@/components/shell";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/messages/[id]">): Promise<Metadata> {
  const t = await getTranslations("messages");
  return pageMeta((await params).locale as Locale, "/messages", t("title"), false);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/messages/[id]">) {
  const { id } = await params;
  await requireSession("buyer", `/messages/${id}`);
  const thread = await loadThread(id, "buyer", (await searchParams).product);
  return <Shell footer={false} search={false}><div className="page"><ThreadPage {...thread} /></div></Shell>;
}
