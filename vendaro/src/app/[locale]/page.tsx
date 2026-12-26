import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Shell } from "@/components/shell";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { brandTagline } from "@/lib/brand";
import { pageMeta } from "@/lib/page-meta";
import { getSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  return pageMeta((await params).locale as Locale, "");
}

export default async function Home({ params }: PageProps<"/[locale]">) {
  const locale = (await params).locale as Locale;
  const [t, session] = await Promise.all([getTranslations("home"), getSession().catch(() => null)]);
  // Search takes the place of this button in Phase C, as designed.
  return (
    <Shell inverse>
      <section className="hero on-inverse">
        <div className="page">
          <h1 className="text-display">{brandTagline(locale)}</h1>
          <p className="text-body-lg">{t("body")}</p>
          <div className="row"><Link className="btn btn--primary btn--lg" href={session ? "/account" : "/sign-up"}>{session ? t("account") : t("create")}</Link></div>
        </div>
      </section>
      <section className="section section--subtle" id="how">
        <div className="page">
          <div className="section-head"><h2 className="text-h2">{t("howTitle")}</h2></div>
          <ol className="how">
            <li><h3 className="text-h3">{t("step1")}</h3><p className="is-secondary">{t("step1Body")}</p></li>
            <li><h3 className="text-h3">{t("step2")}</h3><p className="is-secondary">{t("step2Body")}</p></li>
            <li><h3 className="text-h3">{t("step3")}</h3><p className="is-secondary">{t("step3Body")}</p></li>
          </ol>
        </div>
      </section>
    </Shell>
  );
}
