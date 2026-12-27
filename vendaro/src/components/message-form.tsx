"use client";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import type { SendError } from "@/app/api/messages/route";
import { useRouter } from "@/i18n/navigation";
import { CloseIcon, ErrorIcon, MessageIcon } from "./icons";
import { AboutProduct, AttachButton, choose, ChosenFiles, newKey, post, store } from "./message-parts";
import { ReplyLine } from "./reply-time";
import { Banner } from "./ui";

type Product = Parameters<typeof AboutProduct>[0]["p"];
type Props = { supplier: string; name: string; product?: Product; replyMinutes?: number | null; signedIn: boolean; request?: string; initial?: string; problem?: SendError; cancel?: () => void };

/** The first message to a supplier, or a supplier's answer to a request. Visitors sign in next; their text is kept and sent then. */
export function MessageForm({ supplier, product, replyMinutes, signedIn, request, initial = "", problem, cancel }: Props) {
  const t = useTranslations("messages"), e = useTranslations("sendErrors"), c = useTranslations("common"), v = useTranslations("validation"), router = useRouter(), id = useId();
  const saved = `first:${request ?? supplier}:${product?.id ?? ""}`;
  const [text, setText] = useState(initial), [files, setFiles] = useState<File[]>([]), [error, setError] = useState<SendError | undefined>(problem), [state, setState] = useState<"off" | "ready" | "busy" | "done">("off");
  const key = useRef(""), box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    const old = store.read<{ text: string; key: string } | null>(saved, null);
    key.current = old?.key ?? newKey(); // the same key after a reload, so a second try cannot send twice
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the browser's storage can only be read after the first render
    if (old) setText((now) => now || old.text);
    setState("ready");
  }, [saved]);
  const change = (value: string) => { setText(value); if (error === "empty") setError(undefined); store.write(saved, value ? { text: value, key: key.current } : null); };

  async function send() {
    if (state !== "ready") return;
    if (!text.trim() && !files.length) { setError("empty"); box.current?.focus(); return; }
    setState("busy"); setError(undefined);
    let failed: SendError | undefined, to = "/sign-in?next=/messages";
    if (signedIn) {
      const result = await post({ body: text, key: key.current, supplier, product: product?.id, request }, files);
      if ("error" in result) failed = result.error;
      else to = `${request ? "/supplier" : ""}/messages/${result.conversation}`;
    } else {
      const form = new FormData();
      form.set("body", text); form.set("supplier", supplier); if (product) form.set("product", product.id);
      try {
        const response = await fetch("/api/drafts", { method: "POST", body: form });
        if (!response.ok) failed = ((await response.json()) as { error: SendError }).error;
      } catch { failed = navigator.onLine ? "unknown" : "offline"; }
    }
    if (failed) { setError(failed); setState("ready"); return; }
    store.write(saved, null);
    setState("done"); // stays busy until the next page is there
    router.push(to);
  }
  const busy = state === "busy" || state === "done", invalid = error === "empty";
  return (
    <form className="form" noValidate onSubmit={(x) => { x.preventDefault(); void send(); }}>
      {error && !invalid && <Banner kind="error">{e(error)}</Banner>}
      {product && <AboutProduct p={product} />}
      <div className="field">
        <label htmlFor={id}>{request ? t("yourAnswer") : t("yourMessage")}</label>
        <textarea ref={box} id={id} className="input" dir={text ? "auto" : undefined} maxLength={4000} placeholder={request ? undefined : t("firstPlaceholder")} value={text} onChange={(x) => change(x.target.value)} aria-invalid={invalid || undefined} aria-describedby={`${id}-help`} />
        {invalid ? <span id={`${id}-help`} className="help help--error"><ErrorIcon size="sm" /><span>{v("messageEmpty")}</span></span>
          : <span id={`${id}-help`} className="help"><span>{!signedIn ? t("signInNext") : replyMinutes ? <ReplyLine minutes={replyMinutes} /> : t("privateNote")}</span></span>}
      </div>
      {signedIn && <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><div className="row" style={{ "--gap": "0px" } as React.CSSProperties}><AttachButton add={(added) => { const next = choose(files, added); setFiles(next.files); setError(next.error); }} /><span className="text-body-sm is-secondary">{t("attachHelp")}</span></div>
        <ChosenFiles files={files} remove={(i) => setFiles(files.filter((_, x) => x !== i))} /></div>}
      <div className="dialog-foot" style={{ padding: 0 }}>
        {cancel && <button type="button" className="btn btn--secondary" onClick={cancel}>{c("cancel")}</button>}
        <button type="submit" className="btn btn--primary" disabled={state === "off"} aria-busy={busy || undefined}>{busy && <span className="spinner" aria-hidden="true" />}{signedIn ? t("sendMessage") : t("signInSend")}</button>
      </div>
    </form>
  );
}

/** "Message supplier": opens the form on top of the page. */
export function MessageButton(props: Omit<Props, "cancel">) {
  const t = useTranslations("messages"), c = useTranslations("common"), dialog = useRef<HTMLDialogElement>(null), id = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="btn btn--primary btn--block" onClick={() => { dialog.current?.showModal(); dialog.current?.querySelector("textarea")?.focus(); }}><MessageIcon />{t("messageSupplier")}</button>
      <dialog ref={dialog} className="dialog" aria-labelledby={id}>
        <div className="dialog-head"><h2 id={id} className="text-h3">{t.rich("messageTo", { name: () => <bdi>{props.name}</bdi> })}</h2><button type="button" className="icon-btn" aria-label={c("close")} onClick={close}><CloseIcon /></button></div>
        <div className="dialog-body"><MessageForm {...props} cancel={close} /></div>
      </dialog>
    </>
  );
}
