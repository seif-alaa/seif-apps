"use client";
import { useTranslations } from "next-intl";
import { type ReactNode, useRef } from "react";
import { CloseIcon, ShieldIcon } from "./icons";

/** The badge on a page. It opens what was checked, and when. */
export function VerifiedBadge({ title, intro, open, children }: { title: string; intro: string; open: string; children: ReactNode }) {
  const t = useTranslations("catalog"), c = useTranslations("common"), dialog = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" className="verified" aria-label={open} aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}><ShieldIcon />{t("verified")}</button>
      <dialog ref={dialog} className="dialog" aria-label={title}>
        <section className="verified-panel">
          <header>
            <div className="row" style={{ width: "100%", justifyContent: "space-between" }}><span className="verified verified--lg"><ShieldIcon />{title}</span>
              <button type="button" className="icon-btn" aria-label={c("close")} onClick={() => dialog.current?.close()}><CloseIcon /></button></div>
            <p className="text-body-sm">{intro}</p>
          </header>
          {children}
        </section>
      </dialog>
    </>
  );
}
