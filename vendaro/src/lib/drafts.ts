import "server-only";
import { cookies } from "next/headers";
import type { ErrorKey } from "./action-result";
import { sessionCookie } from "./env";
import { isId } from "./names";
import type { Json } from "./database.types";
import { type db, serviceDb } from "./supabase";
import { requestSchema } from "./validation";

// What a visitor wrote before signing in. The text is in the database; the visitor's cookie holds only its random ids.
const name = "drafts", days = 7, most = 5;
export type MessageDraft = { supplier: string; product: string | null; body: string };
export type RequestDraft = Record<string, string>;
export type Draft = { id: string } & ({ kind: "message"; data: MessageDraft } | { kind: "request"; data: RequestDraft });

const ids = async () => ((await cookies()).get(name)?.value ?? "").split(".").filter(isId).slice(0, most);
async function remember(list: string[]) {
  const store = await cookies();
  if (list.length) store.set(name, list.join("."), { ...sessionCookie(), maxAge: days * 86_400, path: "/" });
  else store.delete(name);
}
export async function readDrafts(): Promise<Draft[]> {
  const list = await ids();
  if (!list.length) return [];
  const { data, error } = await serviceDb().from("visitor_drafts").select("id, kind, data").in("id", list).order("created_at");
  if (error) throw error;
  return data as Draft[];
}
/** A second message to the same supplier about the same product replaces the first one. */
export async function keepDraft(draft: { kind: "message"; data: MessageDraft } | { kind: "request"; data: RequestDraft }) {
  const old = await readDrafts(), service = serviceDb();
  const same = old.filter((d) => d.kind === draft.kind && (d.kind === "request" || (draft.kind === "message" && d.data.supplier === draft.data.supplier && d.data.product === draft.data.product))).map((d) => d.id);
  const { data, error } = await service.from("visitor_drafts").insert({ kind: draft.kind, data: draft.data as Record<string, Json> }).select("id").single();
  if (error) throw error;
  if (same.length) await service.from("visitor_drafts").delete().in("id", same);
  await remember([...old.map((d) => d.id).filter((id) => !same.includes(id)), data.id].slice(-most));
}
export async function dropDrafts(gone?: string[]) {
  const list = await ids(), out = gone ?? list;
  if (!out.length) return;
  await serviceDb().from("visitor_drafts").delete().in("id", out.filter((id) => list.includes(id)));
  await remember(list.filter((id) => !out.includes(id)));
}

const problems: Record<string, ErrorKey> = { supplier_unavailable: "supplierGone", conversation_read_only: "readOnly", too_fast: "tooFast", too_many_conversations: "tooManyConversations", too_many_requests: "tooManyRequests" };
/** Sends everything kept, right after signing in. Says where to go next, or null when there was nothing. What cannot be sent stays kept. */
export async function sendDrafts(supabase: Awaited<ReturnType<typeof db>>): Promise<string | null> {
  const drafts = await readDrafts().catch((e: unknown) => { console.error("drafts", e); return []; });
  if (!drafts.length || (await supabase.rpc("has_accepted_terms")).data !== true) return null; // accepting the terms calls this again
  const sent: { id: string; path: string }[] = [];
  let stuck: string | undefined;
  for (const d of drafts) {
    if (d.kind === "message") {
      // The draft's id is the message's key, so trying twice sends once.
      const { data, error } = await supabase.rpc("send_message", { p_body: d.data.body, p_key: d.id, p_supplier: d.data.supplier, p_product: d.data.product ?? undefined });
      if (error) { console.error("draft", error.message); stuck ??= `/messages/new?${new URLSearchParams({ supplier: d.data.supplier, ...(d.data.product ? { product: d.data.product } : {}), problem: problems[error.message] ?? "unknown" })}`; }
      else sent.push({ id: d.id, path: `/messages/${(data as { conversation: string }).conversation}` });
    } else {
      const row = requestRow(d.data);
      const { data, error } = row ? await supabase.from("sourcing_requests").insert(row).select("id").single() : { data: null, error: new Error("draft is not valid") };
      if (error) { console.error("draft", error.message); stuck ??= `/requests/new?problem=${problems[error.message] ?? "unknown"}`; }
      else sent.push({ id: d.id, path: `/requests/${data!.id}?sent=1` });
    }
  }
  if (sent.length) await dropDrafts(sent.map((s) => s.id));
  return stuck ?? (sent.length === 1 ? sent[0]!.path : sent.every((s) => s.path.startsWith("/requests")) ? "/requests" : "/messages");
}

/** The answers of the request form as a table row, or null when one is not valid. */
export function requestRow(values: Record<string, string>) {
  const parsed = requestSchema.safeParse(values);
  if (!parsed.success) return null;
  const v = parsed.data;
  return { product: v.product, category_id: v.category, details: v.details, quantity: v.quantity, unit: v.unit, budget: v.budget, currency_code: v.budget ? v.currency : null, needed_by: v.neededBy };
}
