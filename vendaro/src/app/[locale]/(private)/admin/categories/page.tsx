import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Table } from "@/components/list";
import { Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/categories">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/categories", t("categories"), false);
}
export default async function Page() {
  await requireSession("admin", "/admin/categories");
  const [t, n, c, { data, error }] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("common"), (await db()).from("categories").select("id, slug, names, parent_id, is_active").order("sort_order").order("slug")]);
  if (error) throw error;
  return (
    <Dashboard area="admin" current="/admin/categories">
      <div className="results-head"><h1 className="text-h1">{n("categories")}</h1><Link className="btn btn--primary" href="/admin/categories/new">{t("addCategory")}</Link></div>
      <Table label={n("categories")} head={[t("categoryNameEn"), t("categoryNameAr"), t("parent"), t("status"), c("open")]}>
        {data.map((x) => (
          <tr key={x.id}><td><bdi lang="en">{label(x.names, "en")}</bdi></td><td><bdi lang="ar">{label(x.names, "ar")}</bdi></td><td>{x.parent_id ? <bdi>{data.find((y) => y.id === x.parent_id)?.slug}</bdi> : t("noParent")}</td>
            <td>{x.is_active ? <Tag kind="success">{t("on")}</Tag> : <Tag>{t("off")}</Tag>}</td><td><Link className="link" href={`/admin/categories/${x.id}`} aria-label={`${c("open")}: ${x.slug}`}>{c("open")}</Link></td></tr>
        ))}
      </Table>
    </Dashboard>
  );
}
