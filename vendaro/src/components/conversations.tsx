import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Link, redirect } from "@/i18n/navigation";
import { type Conversation, type ConversationRow, getConversation, getMessages, listConversations, type Message, type Side } from "@/lib/conversations";
import { getProduct } from "@/lib/catalog";
import { isId } from "@/lib/names";
import { MessageIcon } from "./icons";
import { Pager, paging } from "./list";
import { Thread } from "./thread";
import { Empty, ShortTime } from "./ui";

const home = { buyer: "/messages", supplier: "/supplier/messages" };
export async function ConversationRows({ side, items }: { side: Side; items: ConversationRow[] }) {
  const t = await getTranslations("messages");
  return items.map((c) => {
    const name = c.name ?? t(c.deleted ? "deletedName" : "noName");
    return (
      <Link key={c.id} className="notice" href={`${home[side]}/${c.id}`} prefetch={false}>
        <span className="avatar" aria-hidden="true">{[...name][0]}</span>
        <span className="cut"><b className="text-label"><bdi lang={c.nameLocale}>{name}</bdi></b>{c.company && <span className="text-caption is-muted"> <bdi>{c.company}</bdi></span>}<br />
          <span className="is-secondary">{c.last?.mine && `${t("you")}: `}<bdi>{c.last?.body || (c.last ? t("files", { n: c.last.files }) : "")}</bdi></span></span>
        <span className="row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><ShortTime value={c.at} />{c.unread > 0 && <span className="count"><span className="num" aria-hidden="true">{c.unread}</span><span className="sr-only">{t("countNew", { n: c.unread })}</span></span>}</span>
      </Link>
    );
  });
}
export async function ConversationList({ side, page: value }: { side: Side; page?: string | string[] }) {
  const { page, from } = paging(value), [t, locale] = await Promise.all([getTranslations("messages"), getLocale()]);
  const { total, items } = await listConversations(side, locale, from);
  if (!total) return (
    <Empty icon={<MessageIcon size="lg" />} title={t("empty")} body={side === "buyer" ? t("emptyBuyer") : t("emptySupplier")}>
      {side === "buyer" && <Link className="btn btn--secondary" href="/suppliers">{t("findSuppliers")}</Link>}
    </Empty>
  );
  return <><section className="panel conversations" aria-label={t("title")}><ConversationRows side={side} items={items} /></section><Pager path={home[side]} page={page} total={total} /></>;
}

/** One conversation for the person's own side, or 404 for anyone else. */
export async function loadThread(id: string, side: Side, product: unknown): Promise<{ view: Conversation; messages: Message[]; product?: NonNullable<Message["product"]> }> {
  const locale = await getLocale();
  if (!isId(id)) notFound();
  const [view, messages] = await Promise.all([getConversation(id, locale), getMessages(id, locale)]);
  if (!view || !messages) notFound();
  if (view.side !== side) return redirect({ href: `${home[view.side]}/${id}`, locale });
  const p = side === "buyer" && isId(product) ? await getProduct(product, locale).catch(() => null) : null;
  return { view, messages, product: p?.supplierId === view.supplierId ? { id: p.id, name: p.name, moq: p.moq, unit: p.unit, public: true, photo: p.photo } : undefined };
}
export async function ThreadPage(props: Awaited<ReturnType<typeof loadThread>>) {
  const t = await getTranslations("messages");
  return <div className="thread-page"><Link className="link text-body-sm" href={home[props.view.side]}>{t("allMessages")}</Link><Thread {...props} key={props.view.id} /></div>;
}
