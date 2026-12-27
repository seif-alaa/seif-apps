import Image from "next/image";
import { useLocale } from "next-intl";
import type { ReactNode } from "react";
import iconDark from "@brand/logos/icon-dark.svg";
import iconLight from "@brand/logos/icon-light.svg";
import { Link } from "@/i18n/navigation";
import { brandName } from "@/lib/brand";
import { dayOf, timeOf, zone } from "@/lib/time";
import { CheckIcon, ErrorIcon, InfoIcon, SuccessIcon, WarningIcon } from "./icons";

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
  const text = new Intl.DateTimeFormat("en-GB", { timeZone: zone, day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(value));
  return <time className="num" dir="ltr" dateTime={value}>{text}</time>;
}
export function DateTimeText({ value }: { value: string }) {
  return <><DateText value={value} />{" "}<time className="num" dir="ltr" dateTime={value}>{timeOf(value)}</time></>;
}
/** The time today, the date before that. */
export function ShortTime({ value }: { value: string }) {
  return <span className="text-caption is-muted">{dayOf(value) === dayOf(new Date().toISOString()) ? <time className="num" dir="ltr" dateTime={value}>{timeOf(value)}</time> : <DateText value={value} />}</span>;
}
/** Status in words. Colour and tick only repeat it. */
export function Tag({ kind, children }: { kind?: "success" | "warning" | "error"; children: ReactNode }) {
  return <span className={kind ? `tag tag--${kind}` : "tag"}>{kind === "success" && <CheckIcon size="sm" />}{children}</span>;
}
/** Label and value pairs. A missing value hides its row. */
export function Details({ rows }: { rows: [label: string, value: ReactNode][] }) {
  return <dl className="details">{rows.filter(([, v]) => v !== null && v !== undefined && v !== "").map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
