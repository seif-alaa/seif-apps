import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { ChangeIcon } from "@/components/icons";
import { Pager, paging, Table } from "@/components/list";
import { DateText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/changes">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/changes", t("changes"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/changes">) {
  await requireSession("admin", "/admin/changes");
  const { page, from, to } = paging((await searchParams).page);
  const [t, n, locale, list] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getLocale(),
    (await db()).from("supplier_change_requests").select("id, created_at, suppliers(supplier_texts(locale, display_name))", { count: "exact" }).eq("status", "pending").order("created_at").order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const data = list.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/changes">
      <h1 className="text-h1">{n("changes")}</h1>
      {!data.length ? <Empty icon={<ChangeIcon size="lg" />} title={t("changesEmpty")} body={t("changesEmptyBody")} /> : (
        <Table label={n("changes")} head={[t("company"), t("sent")]}>
          {data.map((r) => {
            const name = pickName(r.suppliers.supplier_texts, locale);
            return <tr key={r.id}><td><Link className="link" href={`/admin/changes/${r.id}`}><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></Link></td><td><DateText value={r.created_at} /></td></tr>;
          })}
        </Table>
      )}
      <Pager path="/admin/changes" page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
