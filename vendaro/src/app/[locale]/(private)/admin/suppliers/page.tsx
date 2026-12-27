import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { FactoryIcon } from "@/components/icons";
import { FilterLinks, Pager, paging, Table } from "@/components/list";
import { DateText, Empty, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { label, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/suppliers">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/suppliers", t("suppliers"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/suppliers">) {
  await requireSession("admin", "/admin/suppliers");
  const query = await searchParams;
  const status = query.status === "suspended" || query.status === "recheck" ? query.status : "", { page, from, to } = paging(query.page);
  let rows = (await db()).from("supplier_state")
    .select("supplier_id, approved_at, suspended_at, recheck_on, suppliers(cities(names), supplier_texts(locale, display_name), supplier_verifications(last_checked_on))", { count: "exact" }).not("approved_at", "is", null);
  if (status === "suspended") rows = rows.not("suspended_at", "is", null);
  if (status === "recheck") rows = rows.lte("recheck_on", isoDay());
  const [t, n, c, locale, list] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("common"), getLocale(),
    rows.order("approved_at", { ascending: false }).order("supplier_id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const data = list.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/suppliers">
      <h1 className="text-h1">{n("suppliers")}</h1>
      <FilterLinks label={t("filterStatus")} path="/admin/suppliers" name="status" current={status} options={[["", c("all")], ["suspended", t("suspended")], ["recheck", t("recheckDue")]]} />
      {!data.length ? <Empty icon={<FactoryIcon size="lg" />} title={t("emptyList")} body={t("emptySuppliers")} /> : (
        <Table label={n("suppliers")} head={[t("company"), t("city"), t("approvedOn"), t("lastChecked"), t("recheckOn"), t("status")]}>
          {data.map((s) => {
            const name = pickName(s.suppliers.supplier_texts, locale), checked = s.suppliers.supplier_verifications?.last_checked_on;
            return (
              <tr key={s.supplier_id}>
                <td><Link className="link" href={`/admin/suppliers/${s.supplier_id}`}><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></Link></td>
                <td>{label(s.suppliers.cities?.names, locale)}</td><td><DateText value={s.approved_at!} /></td><td>{checked && <DateText value={checked} />}</td>
                <td>{s.recheck_on ? <DateText value={s.recheck_on} /> : t("notSet")}</td>
                <td>{s.suspended_at ? <Tag kind="error">{t("suspended")}</Tag> : s.recheck_on && s.recheck_on <= isoDay() ? <Tag kind="warning">{t("recheckDue")}</Tag> : <Tag kind="success">{t("active")}</Tag>}</td>
              </tr>
            );
          })}
        </Table>
      )}
      <Pager path="/admin/suppliers" query={status ? { status } : undefined} page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
