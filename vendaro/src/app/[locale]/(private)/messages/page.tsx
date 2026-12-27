import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ConversationList } from "@/components/conversations";
import { Count, RefreshOnNews } from "@/components/live";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCounts } from "@/lib/conversations";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/messages">): Promise<Metadata> {
  const t = await getTranslations("messages");
  return pageMeta((await params).locale as Locale, "/messages", t("title"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/messages">) {
  const { membership } = await requireSession("buyer", "/messages");
  const [t, counts, { page }] = await Promise.all([getTranslations("messages"), getCounts(), searchParams]);
  return (
    <Shell tab="messages">
      <RefreshOnNews />
      <div className="page listing limit-page">
        <h1 className="text-h1">{t("title")}</h1>
        {membership && <nav className="tabs" aria-label={t("title")}><Link className="tab" href="/messages" aria-current="page">{t("buying")}</Link><Link className="tab" href="/supplier/messages">{t("selling")} <Count of={["supplier"]} initial={counts} /></Link></nav>}
        <ConversationList side="buyer" page={page} />
      </div>
    </Shell>
  );
}
