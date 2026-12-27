import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { canEdit, loadApplication } from "./application";
import { label } from "./names";
import { requireSupplier } from "./session";
import { db } from "./supabase";

/** The application, for its owner. Staff go to the overview, which has no private details. */
export async function ownApplication(path: string) {
  const [{ membership }, locale] = await Promise.all([requireSupplier(path), getLocale()]);
  if (membership.role !== "owner") return redirect({ href: "/supplier", locale });
  const data = await loadApplication("supplier", membership.supplier_id);
  if (!data) throw new Error("This company has no application.");
  return { data, locale };
}
/** One part of the form. A sent application goes to its reading page. */
export async function editableApplication(path: string) {
  const { data, locale } = await ownApplication(path);
  if (!canEdit(data)) return redirect({ href: "/supplier/application", locale });
  return { data, locale };
}
export async function unitNames(locale: string) {
  const { data, error } = await (await db()).from("units").select("code, names").order("sort_order");
  if (error) throw error;
  return data.map((u) => ({ value: u.code, label: label(u.names, locale) }));
}
