import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { BellIcon } from "@/components/icons";
import { Pager, paging } from "@/components/list";
import { RefreshOnNews } from "@/components/live";
import { NoticeLink } from "@/components/notice-link";
import { Shell } from "@/components/shell";
import { Empty, ShortTime } from "@/components/ui";
import type { Locale } from "@/i18n/routing";
import { markAllRead } from "@/lib/message-actions";
import { type Notice, noticePath, noticeText } from "@/lib/notices";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/notifications">): Promise<Metadata> {
  const t = await getTranslations("notices");
  return pageMeta((await params).locale as Locale, "/notifications", t("pageTitle"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/notifications">) {
  await requireSession("buyer", "/notifications");
  const { page, from } = paging((await searchParams).page), locale = await getLocale();
  const [t, { data, error }] = await Promise.all([getTranslations("notices"), (await db()).rpc("my_notifications", { p_locale: locale, p_offset: from })]);
  if (error) throw error;
  const { total, items } = data as unknown as { total: number; items: Notice[] };
  return (
    <Shell tab="none">
      <RefreshOnNews />
      <div className="page listing limit-page">
        {!total ? <><h1 className="text-h1">{t("pageTitle")}</h1><Empty icon={<BellIcon size="lg" />} title={t("empty")} body={t("emptyBody")} /></> : (
          <section className="panel" aria-labelledby="notices">
            <div className="panel-head"><h1 id="notices" className="text-h3">{t("pageTitle")}</h1>{items.some((n) => !n.read) && <form action={markAllRead}><button className="link text-body-sm" style={{ background: "none", border: 0 }}>{t("markAll")}</button></form>}</div>
            {items.map((n) => {
              const { title, detail } = noticeText(n, t as never);
              return (
                <NoticeLink key={n.id} id={n.id} href={noticePath(n)}>
                  <span className="avatar" aria-hidden="true">{n.name ? [...n.name][0] : <BellIcon size="sm" />}</span>
                  <span className="cut"><b className="text-label">{title}</b>{detail && <><br /><span className="is-secondary"><bdi>{detail}</bdi></span></>}</span>
                  <span className="row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><ShortTime value={n.at} />{!n.read && <span className="dot"><span className="sr-only">{t("unread")}</span></span>}</span>
                </NoticeLink>
              );
            })}
          </section>
        )}
        <Pager path="/notifications" page={page} total={total} />
      </div>
    </Shell>
  );
}
