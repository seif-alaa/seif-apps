"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { dbFailed, type FormState, refresh } from "./action-result";
import { allCopies } from "./files";
import { isId } from "./names";
import { safePath } from "./safe-path";
import { getSession } from "./session";
import { db, serviceDb } from "./supabase";
import { aboutSchema, fieldErrors, productSchema, typed } from "./validation";

const maybe = <T>(value: T | null) => value as T;
const supplierId = async () => (await getSession())?.membership?.supplier_id;

/** Saves, and publishes too when that button was pressed. A new product opens again, ready for photos. */
export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  const options = form.getAll("options").map(String).filter((o) => /^[a-z_]{1,40}$/.test(o)), id = form.get("id");
  const values: Record<string, string> = { ...typed(form, ...Object.keys(productSchema.shape), "samples"), options: options.join(",") };
  const parsed = productSchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await supplierId(), v = parsed.data;
  if (!supplier) return { error: "session", values };
  const supabase = await db();
  const saved = await supabase.rpc("save_product", {
    p_supplier: supplier, p_product: maybe(isId(id) ? id : null), p_names: { en: v.nameEn, ar: v.nameAr }, p_descriptions: { en: v.descriptionEn, ar: v.descriptionAr }, p_category: v.category,
    p_moq: maybe(v.moq), p_unit: v.unit, p_price_min: maybe(v.priceMin), p_price_max: maybe(v.priceMax), p_currency: v.currency, p_lead_min: maybe(v.leadMin), p_lead_max: maybe(v.leadMax), p_samples: values.samples === "on", p_options: options, p_delivery_min: maybe(v.deliveryMin) ?? undefined, p_delivery_max: maybe(v.deliveryMax) ?? undefined,
  });
  const failed = (error: { message: string }): FormState => ({ ...dbFailed("save product", error), ...(error.message === "moq_required" ? { fields: { moq: "moqRequired" } } : {}), values });
  if (saved.error) return failed(saved.error);
  if (!isId(id)) {
    refresh();
    return redirect({ href: `/supplier/products/${saved.data}`, locale: await getLocale() });
  }
  if (form.get("intent") === "publish") {
    const { error } = await supabase.rpc("set_product_status", { p_product: id, p_status: "live" });
    if (error) { refresh(); return failed(error); }
  }
  refresh();
  return { saved: true, values };
}
export async function setStatus(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { error } = await (await db()).rpc("set_product_status", { p_product: id, p_status: String(form.get("status")) });
  refresh();
  return error ? dbFailed("product status", error) : {};
}
export async function deleteProduct(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { data, error } = await (await db()).rpc("delete_product", { p_product: id });
  if (error) return dbFailed("delete product", error);
  if (data.length) await serviceDb().storage.from("product-photos").remove(data.flatMap(allCopies));
  refresh();
  return redirect({ href: "/supplier/products", locale: await getLocale() });
}

/** The small buttons under a photo. */
export async function changePhoto(form: FormData) {
  const id = form.get("id"), todo = form.get("todo");
  if (!isId(id)) return;
  const supabase = await db();
  const { data, error } = todo === "remove" ? await supabase.rpc("remove_product_photo", { p_photo: id }) : todo === "main" ? await supabase.rpc("make_main_photo", { p_photo: id })
    : todo === "remove-profile" ? await supabase.rpc("remove_profile_photo", { p_photo: id }) : await supabase.rpc("show_photo_on_profile", { p_photo: id, p_show: todo === "show" });
  if (error) console.error("photo", error.message);
  else if (typeof data === "string") await serviceDb().storage.from(todo === "remove" ? "product-photos" : "supplier-photos").remove(allCopies(data));
  refresh();
}
export async function saveAbout(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "aboutEn", "aboutAr");
  const parsed = aboutSchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await supplierId();
  if (!supplier) return { error: "session", values };
  const { error } = await (await db()).rpc("save_supplier_about", { p_supplier: supplier, p_about: { en: parsed.data.aboutEn, ar: parsed.data.aboutAr } });
  refresh();
  return error ? { ...dbFailed("about", error), values } : { saved: true, values };
}

/** Saves or removes a product or supplier. Visitors sign in first and come back to the same page. */
export async function toggleSaved(form: FormData) {
  const id = form.get("id"), product = form.get("kind") === "product";
  if (!isId(id)) return;
  const session = await getSession();
  if (!session) return redirect({ href: { pathname: "/sign-in", query: { next: safePath(form.get("next"), "/") } }, locale: await getLocale() });
  const supabase = await db(), remove = form.get("saved") === "true";
  const { error } = product
    ? remove ? await supabase.from("saved_products").delete().eq("product_id", id).eq("user_id", session.id) : await supabase.from("saved_products").insert({ product_id: id })
    : remove ? await supabase.from("saved_suppliers").delete().eq("supplier_id", id).eq("user_id", session.id) : await supabase.from("saved_suppliers").insert({ supplier_id: id });
  if (error && error.code !== "23505") console.error("save", error.message); // 23505: already saved
  refresh();
}
