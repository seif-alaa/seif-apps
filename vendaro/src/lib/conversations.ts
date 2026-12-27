import "server-only";
import { cache } from "react";
import { db } from "./supabase";

export type Side = "buyer" | "supplier";
export type Message = {
  id: string; side: Side; body: string; at: string; key: string | null; files: { id: string; name: string; type: string }[]; request: { id: string; product: string } | null;
  product: { id: string; name: string | null; moq: number | null; unit: string; public: boolean; photo: string | null } | null;
};
export type Conversation = {
  id: string; side: Side; supplierId: string; name: string | null; nameLocale?: string; company?: string | null; deleted?: boolean; public: boolean; state: "open" | "gone" | "suspended" | "closed" | "blocked";
  blockedByMe: boolean; reported: boolean; replyMinutes: number | null;
};
export type ConversationRow = { id: string; name: string | null; nameLocale?: string; company?: string | null; deleted?: boolean; at: string; unread: number; last: { body: string; mine: boolean; files: number } | null };
export type Counts = { buyer: number; supplier: number; notifications: number };

const read = <T>({ data, error }: { data: unknown; error: unknown }) => { if (error) throw error; return data as T; };
export const getConversation = async (id: string, locale: string) => read<Conversation | null>(await (await db()).rpc("conversation_view", { p_conversation: id, p_locale: locale }));
export const getMessages = async (id: string, locale: string, before?: string) => read<Message[] | null>(await (await db()).rpc("conversation_messages", { p_conversation: id, p_locale: locale, p_before: before }));
export const listConversations = async (side: Side, locale: string, from = 0, limit = 25, waiting = false) =>
  read<{ total: number; items: ConversationRow[] }>(await (await db()).rpc("my_conversations", { p_side: side, p_locale: locale, p_limit: limit, p_offset: from, p_waiting: waiting }));
/** Conversations with something new, and unread notifications. Zeros when it cannot be read: a badge is never worth an error page. */
export const getCounts = cache(async (): Promise<Counts> => {
  const { data, error } = await (await db()).rpc("my_counts");
  if (error) console.error("counts", error.message);
  return (data as Counts | null) ?? { buyer: 0, supplier: 0, notifications: 0 };
});
/** My conversation with this supplier, as a buyer. */
export const conversationWith = async (supplier: string) => (await (await db()).rpc("my_conversation_with", { p_supplier: supplier })).data as string | null;
