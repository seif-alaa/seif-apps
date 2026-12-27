"use client";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import type { Message } from "@/lib/conversations";
import { readReported } from "@/lib/message-actions";
import { AboutProduct, MessageFiles } from "./message-parts";
import { Banner, DateTimeText } from "./ui";

/** Shows the messages only after the button, and the button is what the log records. */
export function ReportReader({ id, buyer, supplier }: { id: string; buyer: string; supplier: string }) {
  const t = useTranslations("messages"), e = useTranslations("errors");
  const [state, action, pending] = useActionState(readReported, {});
  const name = (m: Message) => (m.side === "buyer" ? buyer : supplier);
  if (!state.messages) return (
    <section className="action-card limit">
      <h2 className="text-h3">{t("readTitle")}</h2><p>{t("readBody")}</p>
      {state.error && <Banner kind="error">{e(state.error)}</Banner>}
      <form action={action}><input type="hidden" name="id" value={id} /><button className="btn btn--primary" aria-busy={pending || undefined}>{pending && <span className="spinner" aria-hidden="true" />}{t("readButton")}</button></form>
    </section>
  );
  return (
    <section className="thread limit" aria-label={t("title")}>
      <div className="thread-log">
        {state.messages.map((m) => (
          <div key={m.id} className="msg-row">
            <div className={`msg msg--${m.side === "buyer" ? "in" : "out"}`}>{m.product && <AboutProduct p={m.product} link />}{m.body && <p className="prose" dir="auto">{m.body}</p>}<MessageFiles files={m.files} /></div>
            <span className={`msg-meta${m.side === "buyer" ? "" : " msg-meta--out"}`}><bdi>{name(m)}</bdi> <DateTimeText value={m.at} /></span>
          </div>
        ))}
      </div>
    </section>
  );
}
