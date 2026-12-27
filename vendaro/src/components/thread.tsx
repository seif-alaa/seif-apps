"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SendError } from "@/app/api/messages/route";
import { Link, useRouter } from "@/i18n/navigation";
import type { Conversation, Message } from "@/lib/conversations";
import { setBlock } from "@/lib/message-actions";
import { dayOf, timeOf } from "@/lib/time";
import { FormDialog } from "./form-dialog";
import { BanIcon, CheckIcon, CloseIcon, ErrorIcon, FlagIcon, MessageIcon, SendIcon } from "./icons";
import { recount, useNews } from "./live";
import { MoreMenu } from "./menu";
import { AboutProduct, AttachButton, choose, ChosenFiles, MessageFiles, newKey, post, store } from "./message-parts";
import { ReplyLine } from "./reply-time";
import { ReportForm } from "./report-form";

type Product = NonNullable<Message["product"]>;
/** A message on its way. It leaves this list when the server has it. */
type Unsent = { key: string; body: string; at: string; files: File[]; lost?: number; product?: Product; error?: SendError };
const pageSize = 50;
const day = (at: string) => dayOf(at).split("-").reverse().join("/");
const sameMessages = (a: Message[], b: Message[]) => { const have = new Map(a.map((m) => [m.id, m])); for (const m of b) have.set(m.id, m); return [...have.values()].sort((x, y) => x.at.localeCompare(y.at) || x.id.localeCompare(y.id)); };

/** One conversation. product: what the next message is about, when the person came from a product. */
export function Thread({ view: first, messages: start, product: about }: { view: Conversation; messages: Message[]; product?: Product }) {
  const t = useTranslations("messages"), e = useTranslations("sendErrors"), c = useTranslations("common"), locale = useLocale(), router = useRouter();
  const saved = `thread:${first.id}`;
  const [view, setView] = useState(first), [list, setList] = useState(start), [more, setMore] = useState(start.length === pageSize), [loading, setLoading] = useState<"older" | "failed">();
  const [unsent, setUnsent] = useState<Unsent[]>([]), [text, setText] = useState(""), [files, setFiles] = useState<File[]>([]), [product, setProduct] = useState(about), [problem, setProblem] = useState<SendError>();
  const block = useRef<HTMLDialogElement>(null), report = useRef<HTMLDialogElement>(null), box = useRef<HTMLTextAreaElement>(null);
  const queue = useRef<Promise<void>>(Promise.resolve()), follow = useRef(true), ready = useRef(false);
  const open = view.state === "open", newest = list.at(-1)?.at, empty = !list.length && !unsent.length;

  // The page was rendered again on the server, for example after a block.
  const [seen, setSeen] = useState(first);
  if (seen !== first) { setSeen(first); setView(first); setList((l) => sameMessages(l, start)); }

  // Text that was not sent survives a reload in this tab. Files cannot, so the message says how many are missing.
  useEffect(() => {
    const old = store.read<{ text?: string; unsent?: (Omit<Unsent, "files"> & { count: number })[] }>(saved, {});
    if (old.text) setText((now) => now || old.text!);
    if (old.unsent?.length) setUnsent(old.unsent.filter((u) => u.body || u.count).map(({ count, ...u }) => ({ ...u, files: [], lost: count || u.lost, error: u.error ?? "unknown" })));
    ready.current = true;
  }, [saved]);
  useEffect(() => { if (ready.current) store.write(saved, text || unsent.length ? { text, unsent: unsent.map(({ files: f, ...u }) => ({ ...u, count: f.length })) } : null); }, [saved, text, unsent]);

  const load = useCallback(async () => {
    try {
      const response = await fetch(`/api/messages?${new URLSearchParams({ conversation: first.id, locale })}`);
      if (!response.ok) return;
      const next = (await response.json()) as { view: Conversation; messages: Message[] };
      setView(next.view);
      setList((l) => sameMessages(l, next.messages));
      setUnsent((u) => u.filter((x) => !next.messages.some((m) => m.key === x.key)));
    } catch { /* the next signal or the poll tries again */ }
  }, [first.id, locale]);
  useNews((n) => { if (!n.conversation || n.conversation === first.id) void load(); });

  // Read, once it is really on the screen.
  useEffect(() => {
    if (!newest) return;
    const mark = () => { if (!document.hidden) void fetch("/api/messages", { method: "PUT", body: JSON.stringify({ conversation: first.id, until: newest }) }).then(recount, () => {}); };
    mark();
    document.addEventListener("visibilitychange", mark);
    return () => document.removeEventListener("visibilitychange", mark);
  }, [first.id, newest]);

  // Stays at the newest message, unless the person scrolled up to read.
  useEffect(() => {
    const at = () => { follow.current = window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160; };
    window.addEventListener("scroll", at, { passive: true });
    return () => window.removeEventListener("scroll", at);
  }, []);
  useLayoutEffect(() => { if (follow.current) window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }); }, [list, unsent]);
  useLayoutEffect(() => { const el = box.current; if (el) { el.style.height = "auto"; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; } }, [text]);

  const patch = (key: string, change: Partial<Unsent>) => setUnsent((all) => all.map((u) => (u.key === key ? { ...u, ...change } : u)));
  function deliver(u: Unsent) { // one after the other, so they arrive in the order they were written
    queue.current = queue.current.then(async () => {
      const result = await post({ body: u.body, key: u.key, conversation: first.id, product: u.product?.id }, u.files);
      if ("error" in result) {
        patch(u.key, { error: result.error });
        if (result.error === "readOnly") await load();
      } else await load();
    });
  }
  function send() {
    const body = text.trim();
    if (!open || (!body && !files.length)) return;
    const u: Unsent = { key: newKey(), body, at: new Date().toISOString(), files, product };
    follow.current = true;
    setUnsent((all) => [...all, u]); setText(""); setFiles([]); setProduct(undefined); setProblem(undefined);
    deliver(u);
    box.current?.focus();
  }
  function retry(u: Unsent) { patch(u.key, { error: undefined, lost: undefined }); deliver({ ...u, error: undefined }); }
  async function older() {
    setLoading("older");
    try {
      const response = await fetch(`/api/messages?${new URLSearchParams({ conversation: first.id, locale, before: list[0]!.at })}`);
      if (!response.ok) throw new Error();
      const { messages } = (await response.json()) as { messages: Message[] };
      const height = document.documentElement.scrollHeight;
      follow.current = false;
      setList((l) => sameMessages(l, messages)); setMore(messages.length === pageSize); setLoading(undefined);
      requestAnimationFrame(() => window.scrollBy({ top: document.documentElement.scrollHeight - height, behavior: "instant" })); // the message being read stays in its place
    } catch { setLoading("failed"); }
  }

  const time = (at: string) => <time className="num" dir="ltr" dateTime={at}>{timeOf(at)}</time>;
  const name = view.name ?? t(view.deleted ? "deletedName" : "noName"), bubble = (m: { body: string; product?: Product | null; files?: Message["files"]; request?: Message["request"] }, mine: boolean) => (
    <div className={`msg msg--${mine ? "out" : "in"}`}>
      <span className="sr-only">{mine ? t("you") : name}: </span>
      {m.request && <p className="text-caption">{t("aboutRequest")} {view.side === "buyer" ? <Link href={`/requests/${m.request.id}`}><bdi>{m.request.product}</bdi></Link> : <bdi>{m.request.product}</bdi>}</p>}
      {m.product && <AboutProduct p={m.product} link />}
      {m.body && <p className="prose" dir="auto">{m.body}</p>}
      {m.files && <MessageFiles files={m.files} />}
    </div>
  );
  let shown = "";
  const dayLine = (at: string) => { const d = dayOf(at); if (d === shown) return null; shown = d; return <span className="thread-day num" dir="ltr">{day(at)}</span>; };
  const menu = [
    ...(view.side === "buyer" && view.public ? [{ text: t("viewSupplier"), run: () => router.push(`/suppliers/${view.supplierId}`) }] : []),
    ...(view.reported ? [] : [{ text: <>{t("report")}<FlagIcon size="sm" /></>, run: () => report.current?.showModal() }]),
    { text: <>{view.blockedByMe ? t("unblock") : t("block")}<BanIcon size="sm" /></>, run: () => block.current?.showModal() },
  ];
  return (
    <section className="thread" aria-labelledby="who">
      <div className="thread-head">
        <span className="avatar" aria-hidden="true">{[...name][0]}</span>
        <div className="grow">
          <h1 id="who" className="text-label"><bdi lang={view.nameLocale}>{name}</bdi></h1>
          {view.side === "buyer" ? view.replyMinutes !== null && <span className="text-caption is-muted"><ReplyLine minutes={view.replyMinutes} /></span> : view.company && <span className="text-caption is-muted"><bdi>{view.company}</bdi></span>}
        </div>
        <MoreMenu label={t("more")} items={menu} />
      </div>
      {empty ? (
        <div className="empty"><MessageIcon size="lg" /><h2 className="text-h3">{t("emptyThread")}</h2><p>{t("emptyThreadBody")}</p></div>
      ) : (
        <div className="thread-log" role="log" aria-label={t("title")} tabIndex={0}>
          {more && <button type="button" className="btn btn--secondary btn--sm older" aria-busy={loading === "older" || undefined} onClick={() => { if (loading !== "older") void older(); }}>{loading === "failed" ? c("tryAgain") : t("older")}</button>}
          {list.map((m) => (
            <div key={m.id} className="msg-row">
              {dayLine(m.at)}
              {bubble(m, m.side === view.side)}
              <span className={`msg-meta${m.side === view.side ? " msg-meta--out" : ""}`}>{m.side === view.side ? <><CheckIcon size="sm" />{t("sent")} {time(m.at)}</> : time(m.at)}</span>
            </div>
          ))}
          {unsent.map((u) => (
            <div key={u.key} className="msg-row">
              {bubble({ body: u.body, product: u.product }, true)}
              {u.files.length > 0 && <span className="msg-meta msg-meta--out">{t("files", { n: u.files.length })}</span>}
              {u.error ? (
                <span className="msg-meta msg-meta--out msg-meta--error" role="alert"><ErrorIcon size="sm" /><span>{t("notSent")} {e(u.error)}{u.lost ? ` ${t("filesLost", { n: u.lost })}` : ""}</span>
                  {(u.body || u.files.length > 0) && open && <button type="button" className="link" onClick={() => retry(u)}>{c("tryAgain")}</button>}
                  <button type="button" className="link" onClick={() => setUnsent((all) => all.filter((x) => x.key !== u.key))}>{t("remove")}</button></span>
              ) : <span className="msg-meta msg-meta--out"><span className="spinner" aria-hidden="true" />{t("sending")}</span>}
            </div>
          ))}
        </div>
      )}
      <form className="composer" onSubmit={(x) => { x.preventDefault(); send(); }}
        onDragOver={(x) => { if (open && x.dataTransfer.types.includes("Files")) x.preventDefault(); }}
        onDrop={(x) => { if (!open || !x.dataTransfer.files.length) return; x.preventDefault(); const next = choose(files, [...x.dataTransfer.files]); setFiles(next.files); setProblem(next.error); }}>
        {!open && <p className="text-body-sm is-secondary composer-note" role="status">{t(view.blockedByMe ? "stateBlockedByMe" : view.state === "gone" ? "stateGone" : view.state === "suspended" ? "stateSuspended" : view.state === "closed" ? "stateClosed" : "stateBlocked")}</p>}
        {open && product && <div className="composer-about"><AboutProduct p={product} /><button type="button" className="icon-btn" aria-label={t("dropProduct")} onClick={() => setProduct(undefined)}><CloseIcon /></button></div>}
        <ChosenFiles files={files} remove={(i) => setFiles(files.filter((_, x) => x !== i))} />
        {problem && <p className="help help--error" role="alert"><ErrorIcon size="sm" /><span>{e(problem)}</span></p>}
        <div className="composer-box" aria-disabled={!open || undefined}>
          <AttachButton disabled={!open} add={(added) => { const next = choose(files, added); setFiles(next.files); setProblem(next.error); box.current?.focus(); }} />
          <textarea ref={box} rows={1} dir={text ? "auto" : undefined} maxLength={4000} aria-label={t("write")} placeholder={open ? t("write") : t("paused")} disabled={!open} value={text} onChange={(x) => setText(x.target.value)}
            onKeyDown={(x) => { if (x.key === "Enter" && !x.shiftKey && !x.nativeEvent.isComposing && window.matchMedia("(hover: hover) and (pointer: fine)").matches) { x.preventDefault(); send(); } }}
            onPaste={(x) => { const added = [...x.clipboardData.files]; if (added.length) { x.preventDefault(); const next = choose(files, added); setFiles(next.files); setProblem(next.error); } }} />
          <button type="submit" className="btn btn--primary" aria-label={t("send")} disabled={!open}><SendIcon /></button>
        </div>
      </form>
      <FormDialog ref={block} action={setBlock} hidden={{ id: view.id, block: view.blockedByMe ? "no" : "yes" }} title={view.blockedByMe ? t("unblockTitle", { name }) : t("blockTitle", { name })} body={view.blockedByMe ? t("unblockBody") : t("blockBody")}
        keep={c("cancel")} confirm={view.blockedByMe ? t("unblock") : t("block")} kind={view.blockedByMe ? "primary" : "danger"} />
      <ReportForm ref={report} id={view.id} name={name} />
    </section>
  );
}
