import "server-only";
import { cache } from "react";
import type { Locale } from "@/i18n/routing";
import { catalogPageSize, type Filters, type FilterGroup } from "./filters";
import { label } from "./names";
import { getSession } from "./session";
import { db } from "./supabase";

// What the public functions in the database return.
export type ProductCardData = {
  id: string; name: string; nameLocale: string; supplierId: string; supplier: string | null; supplierLocale: string | null; moq: number; unit: string; unitOne: string;
  priceMin: number | null; priceMax: number | null; currency: string | null; leadMin: number | null; leadMax: number | null; takingOrders: boolean; demo: boolean; photo: string | null;
};
export type SupplierCardData = {
  id: string; name: string | null; nameLocale: string | null; track: "own_factory" | "without_factory" | null; demo: boolean; city: string | null; country: string | null; categories: string[];
  photo: string | null; products: number; moqMin: number | null; moqMax: number | null; unit: string | null; leadMin: number | null; leadMax: number | null; replyMinutes: number | null;
};
export type SupplierPageData = SupplierCardData & { about: string | null; aboutLocale: string | null; interviewOn: string; qualityOn: string; lastCheckedOn: string | null; photos: string[] };
export type ProductPageData = ProductCardData & { description: string | null; descriptionLocale: string | null; samples: boolean; deliveryMin: number | null; deliveryMax: number | null; category: string; categorySlug: string; options: string[]; photos: string[]; maker: SupplierPageData };
type Counts = Record<string, number>;
type Found<T> = { total: number; similar: boolean; items: T[]; category: Counts; made: Counts; city: Counts; lead?: Counts; without: Partial<Record<FilterGroup, number>> };

const read = <T>({ data, error }: { data: unknown; error: unknown }) => { if (error) throw error; return data as T; };

export async function searchProducts(locale: string, f: Partial<Filters>, more: { limit?: number; supplier?: string } = {}) {
  const limit = more.limit ?? catalogPageSize;
  return read<Found<ProductCardData>>(await (await db()).rpc("search_products", {
    p_locale: locale, p_query: f.q || undefined, p_category: f.category || undefined, p_moq_from: f.moqFrom, p_moq_to: f.moqTo, p_made: f.made?.length ? f.made : undefined, p_lead: f.lead,
    p_currency: f.currency, p_price_from: f.priceFrom, p_price_to: f.priceTo, p_cities: f.city?.length ? f.city : undefined, p_sort: f.sort, p_limit: limit, p_offset: ((f.page ?? 1) - 1) * limit, p_supplier: more.supplier,
  }));
}
export async function searchSuppliers(locale: string, f: Filters) {
  return read<Found<SupplierCardData>>(await (await db()).rpc("search_suppliers", {
    p_locale: locale, p_query: f.q || undefined, p_category: f.category || undefined, p_made: f.made.length ? f.made : undefined, p_cities: f.city.length ? f.city : undefined, p_limit: catalogPageSize, p_offset: (f.page - 1) * catalogPageSize,
  }));
}
export const getProduct = cache(async (id: string, locale: string) => read<ProductPageData | null>(await (await db()).rpc("product_page", { p_product: id, p_locale: locale })));
export const getSupplier = cache(async (id: string, locale: string) => read<SupplierPageData | null>(await (await db()).rpc("supplier_page", { p_supplier: id, p_locale: locale })));
export async function getSaved(locale: string) {
  return read<{ suppliers: SupplierCardData[]; products: ProductCardData[]; hiddenSuppliers: number; hiddenProducts: number }>(await (await db()).rpc("my_saved", { p_locale: locale }));
}

/** Which of these the signed-in person saved. Empty for visitors, and when it cannot be read: a heart is never worth an error page. */
export async function savedIds(kind: "product" | "supplier", ids: string[]): Promise<Set<string>> {
  const session = await getSession().catch(() => null);
  if (!session || !ids.length) return new Set();
  const supabase = await db();
  const { data } = kind === "product" ? await supabase.from("saved_products").select("id:product_id").in("product_id", ids) : await supabase.from("saved_suppliers").select("id:supplier_id").in("supplier_id", ids);
  return new Set((data ?? []).map((x) => x.id));
}

export const getCategories = cache(async (locale: Locale | string) => {
  const { data, error } = await (await db()).from("categories").select("id, parent_id, slug, names").eq("is_active", true).order("sort_order").order("slug");
  if (error) throw error;
  return data.map((c) => ({ id: c.id, parentId: c.parent_id, slug: c.slug, name: label(c.names, locale), leaf: !data.some((x) => x.parent_id === c.id) }));
});
export const getCities = cache(async (locale: Locale | string) => {
  const { data, error } = await (await db()).from("cities").select("slug, names").eq("is_active", true).order("slug");
  if (error) throw error;
  return data.map((c) => ({ value: c.slug, label: label(c.names, locale) }));
});
