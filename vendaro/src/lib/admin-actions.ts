"use server";

import type { z } from "zod";
import { dbFailed, type FormState, refresh } from "./action-result";
import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { isId } from "./names";
import { db } from "./supabase";
import { zone } from "./time";
import { approveSchema, categorySchema, checkSchema, fieldErrors, messageSchema, noteSchema, paymentSchema, planSchema, planSettingsSchema, reasonSchema, recheckSchema, rejectSchema, slotsSchema, typed } from "./validation";

type Client = Awaited<ReturnType<typeof db>>;
type Result = PromiseLike<{ error: { message: string } | null }>;

/** Reads the form, calls one database function, which checks that this is an admin, and refreshes the page. */
async function run<S extends z.ZodObject>(what: string, form: FormData, schema: S | null, call: (db: Client, id: string, v: z.infer<S>) => Result, needsId = true): Promise<FormState> {
  const values = typed(form, ...Object.keys(schema?.shape ?? {}));
  const id = form.get("id");
  if (needsId && !isId(id)) return { error: "unknown", values };
  const parsed = schema?.safeParse(values);
  if (parsed && !parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const { error } = await call(await db(), String(id), parsed?.data as z.infer<S>);
  refresh();
  return error ? { ...dbFailed(what, error), values } : { saved: true, done: Date.now() };
}

export async function invite(_: FormState, form: FormData) { return run("invite", form, null, (db, id) => db.rpc("invite_to_interview", { p_application: id })); }
export async function askSupplier(_: FormState, form: FormData) { return run("ask", form, messageSchema, (db, id, v) => db.rpc("request_information", { p_application: id, p_message: v.message })); }
export async function addNote(_: FormState, form: FormData) { return run("note", form, noteSchema, (db, id, v) => db.rpc("add_application_note", { p_application: id, p_body: v.note })); }
export async function passCheck(_: FormState, form: FormData) {
  return run("check", form, checkSchema, (db, id, v) => db.rpc("pass_check", { p_application: id, p_check: String(form.get("check")), p_checked_on: v.checkedOn, p_note: v.note }));
}
export async function approve(_: FormState, form: FormData) { return run("approve", form, approveSchema, (db, id, v) => db.rpc("approve_application", { p_application: id, p_recheck_on: v.recheckOn ?? undefined })); }
export async function reject(_: FormState, form: FormData) { return run("reject", form, rejectSchema, (db, id, v) => db.rpc("reject_application", { p_application: id, p_reason: v.reason, p_reapply_on: v.reapplyOn })); }
export async function cancelSlot(_: FormState, form: FormData) { return run("cancel slot", form, null, (db, id) => db.rpc("cancel_interview_slot", { p_slot: id })); }
export async function suspend(_: FormState, form: FormData) { return run("suspend", form, reasonSchema, (db, id, v) => db.rpc("suspend_supplier", { p_supplier: id, p_reason: v.reason })); }
export async function restore(_: FormState, form: FormData) { return run("restore", form, null, (db, id) => db.rpc("restore_supplier", { p_supplier: id })); }
export async function recheck(_: FormState, form: FormData) { return run("recheck", form, recheckSchema, (db, id, v) => db.rpc("record_recheck", { p_supplier: id, p_checked_on: v.checkedOn, p_recheck_on: v.recheckOn ?? undefined })); }
export async function acceptChange(_: FormState, form: FormData) { return run("accept change", form, approveSchema, (db, id, v) => db.rpc("review_supplier_change", { p_request: id, p_approve: true, p_recheck_on: v.recheckOn ?? undefined })); }
export async function refuseChange(_: FormState, form: FormData) { return run("refuse change", form, reasonSchema, (db, id, v) => db.rpc("review_supplier_change", { p_request: id, p_approve: false, p_note: v.reason })); }

export async function openSlots(_: FormState, form: FormData): Promise<FormState> {
  let made: number | null = null;
  const state = await run("open slots", form, slotsSchema, async (db, _id, v) => {
    const result = await db.rpc("open_interview_slots", { p_day: v.day, p_time: v.time, p_count: v.count!, p_minutes: v.minutes!, p_method: v.method, p_place: v.place, p_zone: zone });
    made = result.data;
    return result;
  }, false);
  return state.saved && made === 0 ? { error: "noNewSlots", values: typed(form, ...Object.keys(slotsSchema.shape)) } : state;
}

export async function approveProduct(_: FormState, form: FormData) { return run("approve product", form, null, (db, id) => db.rpc("review_product", { p_product: id, p_approve: true })); }
export async function refuseProduct(_: FormState, form: FormData) { return run("refuse product", form, reasonSchema, (db, id, v) => db.rpc("review_product", { p_product: id, p_approve: false, p_note: v.reason })); }
export async function hideProduct(_: FormState, form: FormData) { return run("hide product", form, reasonSchema, (db, id, v) => db.rpc("hide_product", { p_product: id, p_reason: v.reason })); }
export async function unhideProduct(_: FormState, form: FormData) { return run("unhide product", form, null, (db, id) => db.rpc("unhide_product", { p_product: id })); }
export async function setPlan(_: FormState, form: FormData) { return run("plan", form, planSchema, (db, id, v) => db.rpc("set_supplier_plan", { p_supplier: id, p_kind: v.kind, p_until: v.until, p_zone: zone })); }
export async function endPlan(_: FormState, form: FormData) { return run("end plan", form, null, (db, id) => db.rpc("end_supplier_plan", { p_supplier: id })); }
export async function savePlanSettings(_: FormState, form: FormData) {
  return run("plan settings", form, planSettingsSchema, (db, _id, v) => db.rpc("save_plan_settings", { p_price: v.price as number, p_currency: v.currency, p_free_days: v.freeDays!, p_grace_days: v.graceDays!, p_instructions: { en: v.payEn, ar: v.payAr } }), false);
}
export async function recordPayment(_: FormState, form: FormData) { return run("record payment", form, paymentSchema, (db, id, v) => db.rpc("record_offline_payment", { p_supplier: id, p_months: v.months!, p_amount: v.amount!, p_currency: v.currency, p_reference: v.reference ?? "" })); }
export async function confirmPayment(_: FormState, form: FormData) { return run("confirm payment", form, null, (db, id) => db.rpc("decide_payment", { p_payment: id, p_received: true })); }
export async function refusePayment(_: FormState, form: FormData) { return run("refuse payment", form, reasonSchema, (db, id, v) => db.rpc("decide_payment", { p_payment: id, p_received: false, p_reason: v.reason })); }

export async function deleteAccount(_: FormState, form: FormData) { return run("delete account", form, null, (db, id) => db.rpc("delete_account", { p_request: id })); }

export async function saveCategory(_: FormState, form: FormData): Promise<FormState> {
  const id = form.get("id"), values = typed(form, ...Object.keys(categorySchema.shape), "active");
  const parsed = categorySchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const v = parsed.data;
  const { error } = await (await db()).rpc("save_category", { p_category: (isId(id) ? id : null) as string, p_names: { en: v.nameEn, ar: v.nameAr }, p_slug: v.slug, p_parent: v.parent as string, p_terms: v.terms, p_sort: v.order ?? 0, p_active: values.active === "on" });
  refresh();
  if (error) return { ...dbFailed("category", error), values };
  return redirect({ href: "/admin/categories", locale: await getLocale() });
}
