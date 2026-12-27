"use client";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import type { FileError } from "@/lib/files";
import { ErrorIcon, UploadIcon } from "./icons";

type Item = { id: number; name: string; error?: FileError };
const images = "image/jpeg,image/png,image/webp";

/** Sends each chosen file at once. A failed file stays listed with its reason until it is dismissed. */
export function FileUpload({ target, label, product, request }: { target: "sample" | "factory" | "document" | "profile" | "product" | "request"; label: string; product?: string; request?: string }) {
  const t = useTranslations("files");
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const next = useRef(0);
  const [items, setItems] = useState<Item[]>([]);
  const [kind, setKind] = useState("commercial_register");
  const isDocument = target === "document", pdfs = isDocument || target === "request";

  async function send(files: File[]) {
    const queue = files.map((file) => ({ id: next.current++, file }));
    setItems((all) => [...all.filter((i) => !i.error), ...queue.map(({ id, file }) => ({ id, name: file.name }))]);
    for (const { id, file } of queue) {
      let error: FileError | undefined = file.size > 10 * 1024 * 1024 ? "size" : undefined;
      if (!error) {
        const body = new FormData();
        body.set("file", file); body.set("target", target); body.set("kind", kind);
        if (product) body.set("product", product);
        if (request) body.set("request", request);
        try {
          const response = await fetch(request ? "/api/request-files" : "/api/supplier-files", { method: "POST", body });
          if (!response.ok) error = ((await response.json()) as { error: FileError }).error;
        } catch {
          error = "unknown";
        }
      }
      setItems((all) => (error ? all.map((i) => (i.id === id ? { ...i, error } : i)) : all.filter((i) => i.id !== id)));
      if (!error) router.refresh();
    }
  }
  const busy = items.some((i) => !i.error);
  return (
    <div className="stack">
      <div className="row" style={{ alignItems: "end" }}>
        {isDocument && (
          <label className="field text-label">{t("kind")}
            <select className="input" value={kind} onChange={(e) => setKind(e.target.value)}>
              {(["commercial_register", "tax_card", "factory_licence", "other"] as const).map((k) => <option key={k} value={k}>{t(k)}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn btn--secondary" aria-label={`${t("add")}: ${label}`} aria-busy={busy || undefined} onClick={() => { if (!busy) input.current?.click(); }}>
          {busy ? <span className="spinner" aria-hidden="true" /> : <UploadIcon />}{t("add")}
        </button>
        <input ref={input} type="file" hidden multiple accept={pdfs ? `application/pdf,${images}` : images} data-target={target}
          onChange={(e) => { const files = [...(e.target.files ?? [])]; e.target.value = ""; if (files.length) void send(files); }} />
      </div>
      <ul className="stack" aria-live="polite" style={{ "--gap": "var(--space-2)", listStyle: "none", margin: 0, padding: 0 } as React.CSSProperties} hidden={!items.length}>
        {items.map((i) => (
          <li key={i.id} className={i.error ? "help help--error" : "help"}>
            {i.error && <ErrorIcon size="sm" />}
            <span><bdi>{i.name}</bdi>{": "}{i.error ? `${t("failed")} ${t(i.error)}` : t("uploading")}</span>
            {i.error && <button type="button" className="link" style={{ background: "none", border: 0 }} onClick={() => setItems((all) => all.filter((x) => x.id !== i.id))}>{t("dismiss")}</button>}
          </li>
        ))}
      </ul>
    </div>
  );
}
