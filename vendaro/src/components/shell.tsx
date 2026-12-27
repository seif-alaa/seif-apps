import { getLocale, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { brandName, brandTagline } from "@/lib/brand";
import { getSession } from "@/lib/session";
import { ChevronIcon } from "./icons";
import { LanguageSwitch } from "./language-switch";
import { MobileMenu } from "./mobile-menu";
import { Logo } from "./ui";

type Links = { href: string; label: string }[];

/** area: the links of the supplier or admin area, first in the mobile menu. */
export async function Header({ inverse = false, area = [] }: { inverse?: boolean; area?: (Links[number] & { current: boolean })[] }) {
  const [t, c, session] = await Promise.all([getTranslations("header"), getTranslations("common"),
    // A login outage must not take public pages down with it.
    getSession().catch((e: unknown) => { console.error("header session", e); return null; })]);
  const links: Links = [
    session?.membership ? { href: "/supplier", label: t("supplierArea") } : { href: session ? "/supplier/start" : "/supplier/sign-in", label: t("forSuppliers") },
    ...(session?.isAdmin ? [{ href: "/admin", label: t("admin") }] : []),
  ];
  const name = session?.profile.display_name;
  return (
    <header className={inverse ? "header on-inverse" : "header"}>
      <div className="page">
        <Logo inverse={inverse} />
        <nav className="only-desktop" aria-label={c("mainNav")}>{links.map((l) => <Link key={l.href} href={l.href}>{l.label}</Link>)}</nav>
        <div className="header-actions only-desktop">
          <LanguageSwitch inherit />
          {session
            ? <Link href="/account" className="avatar" style={{ textDecoration: "none", color: "var(--text)" }} aria-label={name ? t("accountOf", { name }) : t("account")}>{[...(name ?? t("account"))][0]}</Link>
            : <Link href="/sign-in" className="btn btn--quiet" style={{ color: "inherit" }}>{t("signIn")}</Link>}
        </div>
        <div className="only-mobile">
          <MobileMenu logo={<Logo />}>
            {area.map((l) => <Link key={l.href} href={l.href} aria-current={l.current ? "page" : undefined}>{l.label}<ChevronIcon /></Link>)}
            {links.filter((l) => !area.some((x) => x.href === l.href)).map((l) => <Link key={l.href} href={l.href}>{l.label}<ChevronIcon /></Link>)}
            {session && !area.some((x) => x.href === "/account") && <Link href="/account">{t("account")}<ChevronIcon /></Link>}
            <LanguageSwitch className="" />
            {!session && <div className="drawer-foot"><Link href="/sign-in" className="btn btn--secondary btn--block">{t("signIn")}</Link></div>}
          </MobileMenu>
        </div>
      </div>
    </header>
  );
}

async function Footer() {
  const [t, locale] = await Promise.all([getTranslations("footer"), getLocale()]);
  // Only pages that exist. The rest of the designed links arrive with their pages.
  const groups: { title: string; links: Links }[] = [
    { title: t("buyers"), links: [{ href: "/#how", label: t("howChecking") }, { href: "/sign-up", label: t("createAccount") }] },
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

export function Shell({ children, inverse, footer = true }: { children: ReactNode; inverse?: boolean; footer?: boolean }) {
  return (
    <>
      <Header inverse={inverse} />
      <main id="main">{children}</main>
      {footer && <Footer />}
    </>
  );
}
