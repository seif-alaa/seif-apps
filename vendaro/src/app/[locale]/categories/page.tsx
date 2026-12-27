import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CategoryTiles } from "@/components/catalog";
import { TagsIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { Empty } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getCategories } from "@/lib/catalog";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/categories">): Promise<Metadata> {
  const t = await getTranslations("catalog");
  return pageMeta((await params).locale as Locale, "/categories", t("categoriesTitle"));
}
export default async function Page({ params }: PageProps<"/[locale]/categories">) {
  const [t, categories] = await Promise.all([getTranslations("catalog"), getCategories((await params).locale)]);
  const parents = categories.filter((c) => !c.leaf), loose = categories.filter((c) => c.leaf && !parents.some((p) => p.id === c.parentId));
  return (
    <Shell tab="categories">
      <div className="page listing">
        <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><h1 className="text-h1">{t("categoriesTitle")}</h1><p className="is-secondary">{t("categoriesIntro")}</p></div>
        {!categories.length && <Empty icon={<TagsIcon size="lg" />} title={t("noCategories")} body={t("noCategoriesBody")}><Link className="btn btn--secondary" href="/search">{t("allProducts")}</Link></Empty>}
        {parents.map((p) => (
          <section key={p.id} className="stack">
            <h2 className="text-h2"><Link href={{ pathname: "/search", query: { category: p.slug } }}>{p.name}</Link></h2>
            <CategoryTiles items={categories.filter((c) => c.parentId === p.id)} />
          </section>
        ))}
        {loose.length > 0 && <CategoryTiles items={loose} />}
      </div>
    </Shell>
  );
}
