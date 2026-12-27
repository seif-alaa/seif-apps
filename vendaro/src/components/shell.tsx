import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { brandName, brandTagline } from "@/lib/brand";
import { type Counts, getCounts } from "@/lib/conversations";
import { getSession } from "@/lib/session";
import { BellIcon, ChevronIcon, HeartIcon, HomeIcon, MessageIcon, SearchIcon, TagsIcon, UserIcon } from "./icons";
import { LanguageSwitch } from "./language-switch";
import { Count, Live } from "./live";
import { MobileMenu } from "./mobile-menu";
import { SearchForm } from "./search-form";
import { Logo } from "./ui";

type Links = { href: string; label: string; count?: (keyof Counts)[] }[];

/** area: the links of the supplier or admin area, first in the mobile menu. */
export async function Header({ inverse = false, search = true, area = [] }: { inverse?: boolean; search?: boolean; area?: (Links[number] & { current: boolean })[] }) {
  const [t, c, session] = await Promise.all([getTranslations("header"), getTranslations("common"),
    // A login outage must not take public pages down with it.
    getSession().catch((e: unknown) => { console.error("header session", e); return null; })]);
  const counts = session && await getCounts();
  // Suppliers read their messages in the supplier area. The badge counts both sides.
  const messages = counts?.supplier && !counts.buyer ? "/supplier/messages" : "/messages";
  const badge = (of?: (keyof Counts)[]) => of && counts && <Count of={of} initial={counts} />;
  const links: Links = [
    ...(area.length ? [] : [{ href: "/categories", label: t("categories") }, { href: "/suppliers", label: t("suppliers") }]),
    session?.membership ? { href: "/supplier", label: t("supplierArea") } : { href: session ? "/supplier/start" : "/supplier/sign-in", label: t("forSuppliers") },
    ...(session?.isAdmin ? [{ href: "/admin", label: t("admin") }] : []),
  ];
  const name = session?.profile.display_name;
  return (
    <>
    {counts && <Live initial={counts} />}
    <header className={inverse ? "header on-inverse" : "header"}>
      <div className="page">
        <Logo inverse={inverse} />
        {search && !area.length && <div className="only-desktop header-search"><SearchForm /></div>}
        <nav className="only-desktop" aria-label={c("mainNav")}>{links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}</nav>
        <div className="header-actions only-desktop">
          <LanguageSwitch inherit />
          {session && <Link href="/saved" className="icon-btn" aria-label={t("saved")}><HeartIcon /></Link>}
          {session && <Link href={messages} className="icon-btn"><MessageIcon /><span className="sr-only">{t("messages")} </span>{badge(["buyer", "supplier"])}</Link>}
          {session && <Link href="/notifications" className="icon-btn"><BellIcon /><span className="sr-only">{t("notifications")} </span>{badge(["notifications"])}</Link>}
          {session
            ? <Link href="/account" className="avatar" style={{ textDecoration: "none", color: "var(--text)" }} aria-label={name ? t("accountOf", { name }) : t("account")}>{[...(name ?? t("account"))][0]}</Link>
            : <Link href="/sign-in" className="btn btn--quiet" style={{ color: "inherit" }}>{t("signIn")}</Link>}
        </div>
        <div className="only-mobile" style={{ gridAutoFlow: "column" }}>
          {!area.length && <Link href="/search" className="icon-btn" aria-label={c("search")}><SearchIcon /></Link>}
          <MobileMenu logo={<Logo />}>
            {area.map((l) => <Link key={l.href} href={l.href} aria-current={l.current ? "page" : undefined}><span>{l.label} {badge(l.count)}</span><ChevronIcon /></Link>)}
            {links.filter((l) => !area.some((x) => x.href === l.href)).map((l) => <Link key={l.href} href={l.href}>{l.label}<ChevronIcon /></Link>)}
            {session && !area.length && <Link href="/notifications"><span>{t("notifications")} {badge(["notifications"])}</span><ChevronIcon /></Link>}
            {session && !area.length && <Link href="/requests">{t("requests")}<ChevronIcon /></Link>}
            {session && !area.some((x) => x.href === "/account") && <Link href="/account">{t("account")}<ChevronIcon /></Link>}
            <LanguageSwitch className="" />
            {!session && <div className="drawer-foot"><Link href="/sign-in" className="btn btn--secondary btn--block">{t("signIn")}</Link></div>}
          </MobileMenu>
        </div>
      </div>
    </header>
    </>
  );
}

async function Footer() {
  const [t, locale] = await Promise.all([getTranslations("footer"), getLocale()]);
  // Only pages that exist. The rest of the designed links arrive with their pages.
  const groups: { title: string; links: Links }[] = [
    { title: t("buyers"), links: [{ href: "/categories", label: t("browse") }, { href: "/suppliers", label: t("find") }, { href: "/requests/new", label: t("tellUs") }, { href: "/#how", label: t("howChecking") }, { href: "/sign-up", label: t("createAccount") }] },
    { title: t("suppliers"), links: [{ href: "/supplier/sign-up", label: t("apply") }, { href: "/supplier/sign-in", label: t("supplierSignIn") }] },
    { title: t("company"), links: [{ href: "/terms", label: t("terms") }, { href: "/privacy", label: t("privacy") }] },
  ];
  return (
    <footer className="footer on-inverse">
      <div className="page">
        <div className="cols">
          <div className="stack">
            <Logo inverse />
            <p className="text-body-sm" style={{ color: "var(--text-inverse-muted)", maxWidth: "32ch" }}>{brandTagline(locale)}</p>
          </div>
          {groups.map((g) => (
            <div key={g.title}>
              <h2 className="text-label" style={{ marginBlockEnd: "var(--space-3)" }}>{g.title}</h2>
              <ul>{g.links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
            </div>
          ))}
        </div>
        <div className="legal"><span>© {brandName(locale)}</span><LanguageSwitch className="link" inherit /></div>
      </div>
    </footer>
  );
}

const tabs = [["home", "/", HomeIcon], ["categories", "/categories", TagsIcon], ["messages", "/messages", MessageIcon], ["saved", "/saved", HeartIcon], ["account", "/account", UserIcon]] as const;
export type Tab = (typeof tabs)[number][0];
async function TabBar({ current }: { current: Tab | "none" }) {
  const [t, c, session] = await Promise.all([getTranslations("header"), getTranslations("common"), getSession().catch(() => null)]), counts = session && await getCounts();
  return (
    <nav className="tabbar" aria-label={c("menu")}>
      {tabs.map(([key, href, Icon]) => <Link key={key} href={href} aria-current={key === current ? "page" : undefined}><Icon />{t(key)}{key === "messages" && counts && <Count of={["buyer", "supplier"]} initial={counts} />}</Link>)}
    </nav>
  );
}

/** tab: shows the tab bar below 1024px, with this one marked. */
export function Shell({ children, inverse, footer = true, search, tab }: { children: ReactNode; inverse?: boolean; footer?: boolean; search?: boolean; tab?: Tab | "none" }) {
  return (
    <>
      <Header inverse={inverse} search={search} />
      <main id="main">{children}</main>
      {footer && <Footer />}
      {tab && <TabBar current={tab} />}
    </>
  );
}
