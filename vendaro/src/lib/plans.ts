import "server-only";
import { isPast } from "./time";
import { db } from "./supabase";

export const planStatuses = ["trial", "active", "payment_failed", "cancelled", "expired", "none"] as const;
export type PlanStatus = (typeof planStatuses)[number];
/** What my_plan() in the database returns. price is what this company pays, newPrice what a new subscription costs. */
export type Plan = {
  status: PlanStatus; until: string | null; graceUntil: string | null; online: boolean; price: number | null; currency: string; newPrice: number | null; newCurrency: string;
  freeDays: number; instructions: { en?: string; ar?: string }; approved: boolean; suspended: boolean; claimed: boolean;
};
export async function loadPlan(supplier: string) {
  const { data, error } = await (await db()).rpc("my_plan", { p_supplier: supplier });
  if (error) throw error;
  return data as unknown as Plan;
}
/** A plan runs to the end of its last day, so the stored moment can be the start of the next one. */
export const lastDay = (until: string) => new Date(new Date(until).getTime() - 1).toISOString();
export const running = (p: Plan) => ["trial", "active", "cancelled"].includes(p.status) && !!p.until && !isPast(p.until);
export async function loadPayments(supplier: string) {
  const { data, error } = await (await db()).from("subscription_payments").select("id, provider, amount, currency_code, months, status, reference, note, covers_until, created_at").eq("supplier_id", supplier).neq("status", "started").order("created_at", { ascending: false }).limit(50);
  if (error) throw error;
  return data;
}
export type Payment = Awaited<ReturnType<typeof loadPayments>>[number];
