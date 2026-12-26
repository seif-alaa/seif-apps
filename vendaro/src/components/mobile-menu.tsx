"use client";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef } from "react";
import { usePathname } from "@/i18n/navigation";
import { CloseIcon, MenuIcon } from "./icons";

export function MobileMenu({ logo, children }: { logo: ReactNode; children: ReactNode }) {
  const t = useTranslations("common");
  const menu = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  useEffect(() => menu.current?.close(), [path]);
  return (
    <>
      <button type="button" className="icon-btn" aria-label={t("menu")} aria-haspopup="dialog" onClick={() => menu.current?.showModal()}><MenuIcon /></button>
      <dialog ref={menu} className="drawer" aria-label={t("menu")}>
        <div className="drawer-head">
          {logo}
          <button type="button" className="icon-btn" aria-label={t("closeMenu")} onClick={() => menu.current?.close()}><CloseIcon /></button>
        </div>
        {children}
      </dialog>
    </>
  );
}
