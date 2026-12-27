"use client";
import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from "react";
import { useRouter } from "@/i18n/navigation";
import type { Counts } from "@/lib/conversations";

/** conversation: something changed there. Empty: the connection is back, so look at everything again. */
export type News = { conversation?: string; notification?: boolean };
type Listener = (news: News) => void;

// One connection for the whole page, whatever is mounted. It closes in the background: browsers allow only a few per site.
const listeners = new Set<Listener>();
let source: EventSource | undefined, again: ReturnType<typeof setTimeout> | undefined, poll: ReturnType<typeof setInterval> | undefined, leaving: ReturnType<typeof setTimeout> | undefined;
const tell = (news: News) => { for (const l of listeners) l(news); };
function close() {
  source?.close(); source = undefined;
  clearTimeout(again); clearInterval(poll); poll = undefined;
}
function connect() {
  if (source || document.hidden || !listeners.size) return;
  clearTimeout(again);
  const s = source = new EventSource("/api/live");
  s.addEventListener("ready", () => { clearInterval(poll); poll = undefined; tell({}); });
  s.onmessage = (e) => tell(JSON.parse(e.data as string) as News);
  s.onerror = () => {
    poll ??= setInterval(() => tell({}), 20_000); // still up to date, only slower
    if (s.readyState !== EventSource.CLOSED) return; // the browser tries again by itself
    source = undefined;
    again = setTimeout(connect, 10_000);
  };
}
const onVisible = () => { if (document.hidden) close(); else connect(); };
function listen(listener: Listener) {
  if (!listeners.size) document.addEventListener("visibilitychange", onVisible);
  listeners.add(listener); clearTimeout(leaving); connect();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) { document.removeEventListener("visibilitychange", onVisible); leaving = setTimeout(() => { if (!listeners.size) close(); }, 3_000); }
  };
}
export function useNews(run: Listener) {
  const latest = useEffectEvent(run);
  useEffect(() => listen((n) => latest(n)), []);
}

let counts: Counts | undefined;
const watchers = new Set<() => void>();
const setCounts = (next: Counts) => { counts = next; for (const w of watchers) w(); };
let timer: ReturnType<typeof setTimeout> | undefined;
/** Asks for the numbers again, once for several reasons at the same time. */
export function recount() {
  clearTimeout(timer);
  timer = setTimeout(() => { void fetch("/api/counts").then(async (r) => { if (r.ok) setCounts((await r.json()) as Counts); }, () => {}); }, 250);
}
const subscribe = (w: () => void) => { watchers.add(w); return () => { watchers.delete(w); }; };

/** Keeps the badges right while the page is open. One per page, for signed-in people. */
export function Live({ initial }: { initial: Counts }) {
  const { buyer, supplier, notifications } = initial;
  useEffect(() => setCounts({ buyer, supplier, notifications }), [buyer, supplier, notifications]);
  useNews(recount);
  return null;
}
/** The number on an icon. Nothing at zero. The words for screen readers are part of the link's name. */
export function Count({ of, initial }: { of: (keyof Counts)[]; initial: Counts }) {
  const t = useTranslations("messages"), now = useSyncExternalStore(subscribe, () => counts, () => undefined) ?? initial;
  const n = of.reduce((sum, k) => sum + now[k], 0);
  return n > 0 ? <span className="count"><span aria-hidden="true" className="num">{n > 99 ? "99+" : n}</span><span className="sr-only">{t("countNew", { n })}</span></span> : null;
}
/** Shows the page again with fresh data when something happens. */
export function RefreshOnNews() {
  const router = useRouter();
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);
  useNews(() => { clearTimeout(wait.current); wait.current = setTimeout(() => router.refresh(), 300); });
  return null;
}
