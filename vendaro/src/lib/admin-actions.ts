"use server";

import type { z } from "zod";
import { dbFailed, type FormState, refresh } from "./action-result";
import { isId } from "./names";
import { db } from "./supabase";
import { zone } from "./time";
import { approveSchema, checkSchema, fieldErrors, messageSchema, noteSchema, reasonSchema, recheckSchema, rejectSchema, slotsSchema, typed } from "./validation";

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
