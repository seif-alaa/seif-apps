import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { type Counts, getCounts } from "@/lib/conversations";
import { getSession } from "@/lib/session";
import { ApplicationIcon, BellIcon, CalendarIcon, ChangeIcon, FactoryIcon, FlagIcon, GridIcon, HistoryIcon, MessageIcon, PhotoIcon, PlanIcon, ProductIcon, RequestIcon, ShieldIcon, TagsIcon, UserIcon, UserXIcon } from "./icons";
import { LanguageSwitch } from "./language-switch";
import { Count } from "./live";
import { Header } from "./shell";
import { Logo } from "./ui";

const areas = {
  supplier: [["/supplier", "overview", GridIcon], ["/supplier/messages", "messages", MessageIcon], ["/supplier/requests", "requests", RequestIcon], ["/supplier/products", "products", ProductIcon], ["/supplier/profile", "profile", PhotoIcon], ["/supplier/application", "application", ApplicationIcon], ["/supplier/verification", "verification", ShieldIcon], ["/supplier/plan", "plan", PlanIcon], ["/notifications", "notifications", BellIcon], ["/account", "account", UserIcon]],
  admin: [["/admin", "overview", GridIcon], ["/admin/applications", "applications", ApplicationIcon], ["/admin/interviews", "interviews", CalendarIcon], ["/admin/suppliers", "suppliers", FactoryIcon], ["/admin/subscriptions", "subscriptions", PlanIcon],
    ["/admin/requests", "requests", RequestIcon], ["/admin/reports", "reports", FlagIcon], ["/admin/products", "products", ProductIcon], ["/admin/categories", "categories", TagsIcon], ["/admin/changes", "changes", ChangeIcon], ["/admin/accounts", "accounts", UserXIcon], ["/admin/log", "log", HistoryIcon], ["/notifications", "notifications", BellIcon], ["/account", "account", UserIcon]],
} as const;
const badges: Record<string, (keyof Counts)[] | undefined> = { "/supplier/messages": ["supplier"], "/notifications": ["notifications"] };
const ownerOnly = ["/supplier/profile", "/supplier/application", "/supplier/verification", "/supplier/plan"];

/** Side menu on wide screens. Below 1024px the same links are in the header menu. */
export async function Dashboard({ area, current, children }: { area: keyof typeof areas; current: string; children: ReactNode }) {
  const [t, c, session, counts] = await Promise.all([getTranslations("nav"), getTranslations("common"), getSession(), getCounts()]);
  const items = areas[area].filter(([href]) => session?.membership?.role === "owner" || !ownerOnly.includes(href));
  return (
    <>
      <div className="only-mobile"><Header area={items.map(([href, key]) => ({ href, label: t(key), count: badges[href], current: href === current }))} /></div>
      <div className="dash" style={{ flex: 1 }}>
        <nav className="side on-inverse" aria-label={c("mainNav")}>
          <Logo inverse />
          {items.map(([href, key, Icon]) => <Link key={href} href={href} aria-current={href === current ? "page" : undefined}><Icon />{t(key)}{badges[href] && <Count of={badges[href]} initial={counts} />}</Link>)}
          <LanguageSwitch className="" />
        </nav>
        <main id="main" className="dash-main">{children}</main>
      </div>
    </>
  );
}
