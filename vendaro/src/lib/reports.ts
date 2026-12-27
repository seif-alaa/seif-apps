import "server-only";
import { db } from "./supabase";
export type Report = {
  id: string; side: "buyer" | "supplier"; reason: "spam" | "abuse" | "fraud" | "other"; details: string | null; at: string; closedAt: string | null; note: string | null; conversationId: string; conversationClosed: boolean;
  supplierId: string; supplier: string | null; buyer: string | null;
};
/** Who reported what. Never any message. */
export async function getReports(locale: string, by: { open?: boolean; from?: number; report?: string }) {
  const { data, error } = await (await db()).rpc("admin_reports", { p_locale: locale, p_open: by.open, p_offset: by.from, p_report: by.report });
  if (error) throw error;
  return data as unknown as { total: number; items: Report[] };
}
