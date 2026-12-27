"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { dbFailed, type ErrorKey, type FormState, refresh } from "./action-result";
import type { Message } from "./conversations";
import { dropDrafts, keepDraft, requestRow } from "./drafts";
import { isId } from "./names";
import { withinLimit } from "./rate-limit";
import { getSession } from "./session";
import { db, serviceDb } from "./supabase";
import { fieldErrors, reportSchema, requestSchema, typed } from "./validation";

export async function setBlock(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { error } = await (await db()).rpc("set_block", { p_conversation: id, p_blocked: form.get("block") === "yes" });
  refresh();
  return error ? dbFailed("block", error) : { saved: true };
}
export async function report(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id"), values = typed(form, "reason", "details"), parsed = reportSchema.safeParse(values);
  if (!isId(id)) return { error: "unknown", values };
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const { error } = await (await db()).rpc("report_conversation", { p_conversation: id, p_reason: parsed.data.reason, p_details: parsed.data.details ?? "" });
  refresh();
  return error ? { ...dbFailed("report", error), values } : { saved: true, done: Date.now() };
}

export async function discardDrafts() {
  await dropDrafts();
  refresh();
}

/** Visitors sign in first. Their answers are kept and sent then. */
export async function createRequest(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, ...Object.keys(requestSchema.shape)), parsed = requestSchema.safeParse(values), locale = await getLocale();
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  if (!(await getSession())) {
    try {
      if (!(await withinLimit("draft", "request", 5000, 20))) return { error: "tooMany", values };
      await keepDraft({ kind: "request", data: values });
    } catch (error) {
      console.error("draft", error);
      return { error: "unknown", values };
    }
    return redirect({ href: { pathname: "/sign-in", query: { next: "/requests" } }, locale });
  }
  const { data, error } = await (await db()).from("sourcing_requests").insert(requestRow(values)!).select("id").single();
  if (error) return { ...dbFailed("request", error), values };
  await dropDrafts();
  refresh();
  return redirect({ href: `/requests/${data.id}?sent=1`, locale });
}
export async function closeRequest(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { error } = await (await db()).rpc("close_request", { p_request: id });
  refresh();
  return error ? dbFailed("close request", error) : { saved: true };
}
export async function removeRequestFile(form: FormData) {
  const id = form.get("id");
  if (!isId(id)) return;
  const { data, error } = await (await db()).rpc("remove_request_file", { p_file: id });
  if (error) console.error("request file", error.message);
  else await serviceDb().storage.from("request-files").remove([data]);
  refresh();
}

export async function markAllRead() {
  const { error } = await (await db()).rpc("mark_notifications_read");
  if (error) console.error("notifications", error.message);
  refresh();
}
const topics = ["messages", "saved", "requests"] as const;
export async function savePreferences(_: FormState, form: FormData): Promise<FormState> {
  const shown = topics.filter((t) => form.get(`has_${t}`)), values = Object.fromEntries(shown.map((t) => [t, form.get(t) === "on" ? "on" : ""])), supabase = await db();
  const results = await Promise.all(shown.map((t) => supabase.rpc("set_notification_preference", { p_topic: t, p_channel: "email", p_enabled: values[t] === "on" })));
  const error = results.find((r) => r.error)?.error;
  return error ? { ...dbFailed("preferences", error), values } : { saved: true, values };
}

// ---------------------------------------------------------------- admin. The database checks and logs each of these.
export async function matchRequest(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id"), supplier = form.get("supplier"), supabase = await db();
  if (!isId(id) || !isId(supplier)) return { error: "unknown" };
  const { error } = form.get("remove") ? await supabase.rpc("unmatch_sourcing_request", { p_request: id, p_supplier: supplier }) : await supabase.rpc("match_sourcing_request", { p_request: id, p_supplier: supplier });
  refresh();
  return error ? dbFailed("match", error) : {};
}
export type Reading = { error?: ErrorKey; messages?: Message[] };
/** Every press is one entry in the activity log. */
export async function readReported(_: Reading, form: FormData): Promise<Reading> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { data, error } = await (await db()).rpc("read_reported_conversation", { p_report: id, p_locale: await getLocale() });
  return error ? { error: dbFailed("read report", error).error } : { messages: data as Message[] };
}
export async function closeReport(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id"), values = typed(form, "note");
  if (!isId(id)) return { error: "unknown", values };
  if (values.note!.length > 2000) return { error: "fields", fields: { note: "text" }, values };
  const { error } = await (await db()).rpc("close_report", { p_report: id, p_close_conversation: form.get("close") === "yes", p_note: values.note! });
  refresh();
  return error ? { ...dbFailed("close report", error), values } : { saved: true };
}
export async function reopenConversation(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id");
  if (!isId(id)) return { error: "unknown" };
  const { error } = await (await db()).rpc("reopen_conversation", { p_report: id });
  refresh();
  return error ? dbFailed("reopen", error) : { saved: true };
}
