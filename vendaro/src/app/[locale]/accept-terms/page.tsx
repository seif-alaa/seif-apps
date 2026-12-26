import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Form, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import { Link, redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { acceptTerms, signOut } from "@/lib/actions";
import { pageMeta } from "@/lib/page-meta";
import { getSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/accept-terms">): Promise<Metadata> {
  const t = await getTranslations("terms");
  return pageMeta((await params).locale as Locale, "/accept-terms", t("title"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/accept-terms">) {
  const [t, f, session, { next }] = await Promise.all([getTranslations("terms"), getTranslations("footer"), getSession(), searchParams]);
  if (!session) return redirect({ href: "/sign-in", locale: await getLocale() });
  if (session.acceptedTerms) return redirect({ href: "/account", locale: await getLocale() });
  return (
    <Shell footer={false}>
      <div className="narrow">
        <h1 className="text-h1">{t("title")}</h1>
        <p>{t("body")}</p>
        <ul className="stack">
          <li><Link className="link" href="/terms" target="_blank">{f("terms")}</Link></li>
          <li><Link className="link" href="/privacy" target="_blank">{f("privacy")}</Link></li>
        </ul>
        <Form action={acceptTerms} hidden={{ next: typeof next === "string" ? next : undefined }}><Submit block>{t("button")}</Submit></Form>
        <form action={signOut}><button className="btn btn--secondary btn--block">{t("signOut")}</button></form>
      </div>
    </Shell>
  );
}
