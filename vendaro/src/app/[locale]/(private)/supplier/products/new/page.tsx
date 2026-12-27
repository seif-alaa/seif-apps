import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Submit } from "@/components/form";
import { ProductForm } from "@/components/product-form";
import type { Locale } from "@/i18n/routing";
import { approvedSupplier } from "@/lib/own-products";
import { pageMeta } from "@/lib/page-meta";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/products/new">): Promise<Metadata> {
  const t = await getTranslations("products");
  return pageMeta((await params).locale as Locale, "/supplier/products/new", t("newTitle"), false);
}
export default async function Page() {
  await approvedSupplier("/supplier/products/new");
  const t = await getTranslations("products");
  return (
    <Dashboard area="supplier" current="/supplier/products">
      <h1 className="text-h1">{t("newTitle")}</h1>
      <ProductForm><Submit>{t("saveNew")}</Submit></ProductForm>
    </Dashboard>
  );
}
