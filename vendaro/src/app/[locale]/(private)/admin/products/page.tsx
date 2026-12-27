import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { ProductIcon } from "@/components/icons";
import { FilterLinks, Pager, paging, Table } from "@/components/list";
import { ProductState } from "@/components/product-status";
import { DateText, Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

const states = ["waiting", "live", "hidden"] as const;
export async function generateMetadata({ params }: PageProps<"/[locale]/admin/products">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/products", t("products"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/products">) {
  await requireSession("admin", "/admin/products");
  const query = await searchParams, status = states.find((s) => s === query.status) ?? "", { page, from, to } = paging(query.page);
  let rows = (await db()).from("products").select("id, status, review, hidden_at, submitted_at, product_texts(locale, name), suppliers(supplier_texts(locale, display_name))", { count: "exact" });
  rows = status === "waiting" ? rows.eq("review", "waiting").order("submitted_at") : rows.order("created_at", { ascending: false }); // oldest first when someone waits
  if (status === "live") rows = rows.neq("status", "draft").is("hidden_at", null);
  if (status === "hidden") rows = rows.not("hidden_at", "is", null);
  const [t, n, p, c, locale, list] = await Promise.all([getTranslations("admin"), getTranslations("nav"), getTranslations("products"), getTranslations("common"), getLocale(), rows.order("id").range(from, to)]);
  if (list.error && list.error.code !== "PGRST103") throw list.error;
  const data = list.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/products">
      <h1 className="text-h1">{n("products")}</h1>
      <FilterLinks label={t("filterStatus")} path="/admin/products" name="status" current={status} options={[["", c("all")], ...states.map((s): [string, string] => [s, p(s)])]} />
      {!data.length ? <Empty icon={<ProductIcon size="lg" />} title={t("emptyList")} body={t("emptyProducts")} /> : (
        <Table label={n("products")} head={[p("product"), t("supplier"), t("sentOn"), t("status")]}>
          {data.map((x) => {
            const name = x.product_texts.find((y) => y.locale === locale && y.name) ?? x.product_texts.find((y) => y.name), supplier = pickName(x.suppliers.supplier_texts, locale);
            return (
              <tr key={x.id}><td><Link className="link" href={`/admin/products/${x.id}`}><bdi lang={name?.locale}>{name?.name}</bdi></Link></td><td><bdi lang={supplier?.lang}>{supplier?.text}</bdi></td>
                <td>{x.submitted_at && <DateText value={x.submitted_at} />}</td><td><ProductState p={x} /></td></tr>
            );
          })}
        </Table>
      )}
      <Pager path="/admin/products" query={status ? { status } : undefined} page={page} total={list.count ?? 0} />
    </Dashboard>
  );
}
