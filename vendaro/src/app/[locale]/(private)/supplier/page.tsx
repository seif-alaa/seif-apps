import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { GridIcon, ShieldIcon, UserIcon } from "@/components/icons";
import { LanguageSwitch } from "@/components/language-switch";
import { Header } from "@/components/shell";
import { Empty, Logo } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier">): Promise<Metadata> {
  const t = await getTranslations("supplier");
  return pageMeta((await params).locale as Locale, "/supplier", t("overview"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/supplier">) {
  const { membership, id } = await requireSupplier("/supplier");
  const { locale } = await params;
  const supabase = await db();
  const [t, c, texts, team] = await Promise.all([
    getTranslations("supplier"), getTranslations("common"),
    supabase.from("supplier_texts").select("locale, display_name").eq("supplier_id", membership.supplier_id),
    supabase.from("supplier_members").select("user_id, role").eq("supplier_id", membership.supplier_id).order("created_at"),
  ]);
  if (texts.error ?? team.error) throw texts.error ?? team.error;
  const name = texts.data!.find((x) => x.locale === locale) ?? texts.data![0];
  return (
    <>
      <div className="only-mobile"><Header /></div>
      <div className="dash" style={{ flex: 1 }}>
        <nav className="side on-inverse" aria-label={c("mainNav")}>
          <Logo inverse />
          <Link href="/supplier" aria-current="page"><GridIcon />{t("overview")}</Link>
          <Link href="/account"><UserIcon />{t("settings")}</Link>
          <LanguageSwitch className="" />
        </nav>
        <main id="main" className="dash-main">
          <h1 className="text-h1"><bdi lang={name?.locale}>{name?.display_name ?? t("overview")}</bdi></h1>
          <Empty icon={<ShieldIcon size="lg" />} title={t("readyTitle")} body={t("readyBody")} />
          <section className="panel" aria-labelledby="team">
            <div className="panel-head"><h2 id="team" className="text-h3">{t("teamTitle")}</h2></div>
            <table className="table">
              <thead><tr><th>{t("person")}</th><th>{t("role")}</th></tr></thead>
              <tbody>{team.data!.map((m) => <tr key={m.user_id}><td>{m.user_id === id ? t("you") : t("teamMember")}</td><td>{m.role === "owner" ? t("owner") : t("staff")}</td></tr>)}</tbody>
            </table>
          </section>
        </main>
      </div>
    </>
  );
}
