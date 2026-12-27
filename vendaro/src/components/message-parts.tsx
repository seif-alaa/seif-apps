"use client";
import { useTranslations } from "next-intl";
import { type RefObject, useRef } from "react";
import { Link } from "@/i18n/navigation";
import type { SendError } from "@/app/api/messages/route";
import type { Message } from "@/lib/conversations";
import { AttachIcon, CloseIcon, FileIcon, PhotoIcon } from "./icons";

export const mostFiles = 5, maxFile = 10 * 1024 * 1024, accept = "application/pdf,image/jpeg,image/png,image/webp";

type Product = { id: string; name: string | null; moq: number | null; unit: string; photo: string | null; public?: boolean };
/** The product a message is about. */
export function AboutProduct({ p, link = false, children }: { p: Product; link?: boolean; children?: React.ReactNode }) {
  const t = useTranslations("messages"), c = useTranslations("catalog");
  const name = <b className="text-label"><bdi>{p.name ?? t("noProduct")}</bdi></b>;
  return (
    <div className="msg-product">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <span className="photo photo--square">{p.photo ? <img src={`/api/files/product/${p.photo}?w=480`} alt="" loading="lazy" /> : <span className="photo-empty"><PhotoIcon /></span>}</span>
      <span>{link && p.public ? <Link href={`/products/${p.id}`} prefetch={false}>{name}</Link> : name}<br />
        <span className="text-caption is-muted">{p.moq && <>{c("moq")} <span className="num" dir="ltr">{p.moq.toLocaleString("en")}</span> {p.unit}</>}</span>{children}</span>
    </div>
  );
}
/** Images as pictures, PDFs as links. */
export function MessageFiles({ files }: { files: Message["files"] }) {
  const t = useTranslations("messages");
  return files.length > 0 && (
    <ul className="msg-files">
      {files.map((f) => (
        <li key={f.id}>
          {f.type === "application/pdf" ? <a className="chip" href={`/api/files/message/${f.id}`} download><FileIcon size="sm" /><bdi>{f.name}</bdi></a>
            // eslint-disable-next-line @next/next/no-img-element
            : <a href={`/api/files/message/${f.id}`} target="_blank" rel="noreferrer"><img src={`/api/files/message/${f.id}`} alt={t("photoNamed", { name: f.name })} loading="lazy" /></a>}
        </li>
      ))}
    </ul>
  );
}
/** Files chosen but not sent yet. */
export function ChosenFiles({ files, remove }: { files: File[]; remove: (index: number) => void }) {
  const t = useTranslations("files");
  return files.length > 0 && (
    <ul className="row chosen">
      {files.map((f, i) => <li key={i}><button type="button" className="chip" aria-label={t("remove", { name: f.name })} onClick={() => remove(i)}><FileIcon size="sm" /><bdi>{f.name}</bdi><CloseIcon size="sm" /></button></li>)}
    </ul>
  );
}
/** Adds to the chosen files, and says why a file was left out. */
export function choose(old: File[], added: File[]): { files: File[]; error?: SendError } {
  const fit = added.filter((f) => f.size <= maxFile), typed = fit.filter((f) => !f.type || accept.split(",").includes(f.type)), files = [...old, ...typed];
  return { files: files.slice(0, mostFiles), error: files.length > mostFiles ? "tooManyFiles" : fit.length < added.length ? "fileSize" : typed.length < fit.length ? "fileType" : undefined };
}
export function AttachButton({ add, disabled, input }: { add: (files: File[]) => void; disabled?: boolean; input?: RefObject<HTMLInputElement | null> }) {
  const t = useTranslations("messages"), own = useRef<HTMLInputElement>(null), ref = input ?? own;
  return (
    <>
      <button type="button" className="icon-btn" aria-label={t("attach")} aria-disabled={disabled || undefined} onClick={() => { if (!disabled) ref.current?.click(); }}><AttachIcon /></button>
      <input ref={ref} type="file" hidden multiple accept={accept} onChange={(e) => { const list = [...(e.target.files ?? [])]; e.target.value = ""; if (list.length) add(list); }} />
    </>
  );
}

/** Sends one message. An answer or a reason, never an exception. */
export async function post(fields: Record<string, string | undefined>, files: File[]): Promise<{ id: string; conversation: string } | { error: SendError }> {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) if (v) form.set(k, v);
  for (const f of files) form.append("files", f);
  try {
    const response = await fetch("/api/messages", { method: "POST", body: form, signal: AbortSignal.timeout(files.length ? 180_000 : 30_000) });
    return (await response.json()) as { id: string; conversation: string } | { error: SendError };
  } catch {
    return { error: navigator.onLine ? "unknown" : "offline" };
  }
}
/** crypto.randomUUID() is missing on plain http addresses, such as a phone on the local network. */
export const newKey = () => {
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 15) | 64; b[8] = (b[8]! & 63) | 128;
  return [...b].map((x, i) => ([4, 6, 8, 10].includes(i) ? "-" : "") + x.toString(16).padStart(2, "0")).join("");
};
export const store = {
  read<T>(key: string, fallback: T): T { try { return (JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null) ?? fallback; } catch { return fallback; } },
  write(key: string, value: unknown) { try { if (value) sessionStorage.setItem(key, JSON.stringify(value)); else sessionStorage.removeItem(key); } catch { /* private window or full: the text is still on the page */ } },
};
