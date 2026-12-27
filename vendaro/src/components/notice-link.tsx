"use client";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { recount } from "./live";
/** Opening a notification marks it as read, without waiting for it. */
export function NoticeLink({ id, href, children }: { id: string; href: string; children: ReactNode }) {
  return <Link className="notice" href={href} prefetch={false} onClick={() => { void fetch("/api/notifications", { method: "POST", body: id, keepalive: true }).then(recount, () => {}); }}>{children}</Link>;
}
