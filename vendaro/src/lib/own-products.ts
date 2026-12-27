import "server-only";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { requireSupplier } from "./session";
import { db } from "./supabase";

/** Products are for approved, not suspended companies. Everyone else goes to the overview, which says why. */
export async function approvedSupplier(path: string, owner = false) {
  const { membership } = await requireSupplier(path), id = membership.supplier_id, supabase = await db();
  const { data, error } = await supabase.from("supplier_state").select("approved_at, suspended_at").eq("supplier_id", id).single();
  if (error) throw error;
  if (!data.approved_at || data.suspended_at || (owner && membership.role !== "owner")) return redirect({ href: "/supplier", locale: await getLocale() });
  const access = await supabase.rpc("supplier_visibility", { p_supplier: id });
  if (access.error) throw access.error;
  return { id, supabase, owner: membership.role === "owner", isPublic: access.data === "public" };
}
/** The first three products are looked at by an admin. */
export async function goesLiveAtOnce(supplier: string) {
  const { count, error } = await (await db()).from("products").select("id", { count: "exact", head: true }).eq("supplier_id", supplier).eq("review", "approved");
  if (error) throw error;
  return (count ?? 0) >= 3;
}
