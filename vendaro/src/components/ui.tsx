import Image from "next/image";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import iconDark from "@brand/logos/icon-dark.svg";
import iconLight from "@brand/logos/icon-light.svg";
import { Link } from "@/i18n/navigation";
import { brandName } from "@/lib/brand";
import { ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./icons";

export function Logo({ inverse = false }: { inverse?: boolean }) {
  return (
    <Link className="logo" href="/">
      <Image src={inverse ? iconDark : iconLight} alt="" width={32} height={32} unoptimized />
      <span>{brandName(useLocale())}</span>
    </Link>
  );
}

const icons = { error: ErrorIcon, warning: WarningIcon, success: SuccessIcon, info: InfoIcon };
export function Banner({ kind, title, children, action }: { kind: keyof typeof icons; title?: string; children?: ReactNode; action?: ReactNode }) {
  const Icon = icons[kind];
  return (
    <div className={`banner banner--${kind}`} role={kind === "error" ? "alert" : "status"}>
      <Icon />
      <div>{title && <b>{title}</b>}{children}</div>
      {action}
    </div>
  );
}

export function Empty({ icon, title, body, children, level: Level = "h2" }: { icon: ReactNode; title: string; body: string; children?: ReactNode; level?: "h1" | "h2" }) {
  return (
    <div className="empty">
      {icon}
      <Level className="text-h3">{title}</Level>
      <p>{body}</p>
      {children}
    </div>
  );
}

/** Day, month, year in both languages, with Western digits. */
export function DateText({ value }: { value: string }) {
  const text = new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Cairo", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
  return <time className="num" dir="ltr" dateTime={value}>{text}</time>;
}
