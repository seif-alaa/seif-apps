"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";
import { dbFailed, type FormState, refresh } from "./action-result";
import { allCopies } from "./files";
import { isId } from "./names";
import { getSession } from "./session";
import { db, serviceDb } from "./supabase";
import { answerSchema, changeSchema, companySchema, fieldErrors, productionSchema, typed } from "./validation";

// The generated types leave out that these arguments may be null.
const maybe = <T>(value: T | null) => value as T;
async function mySupplier() {
  return (await getSession())?.membership?.supplier_id;
}
const goTo = async (href: string) => redirect({ href, locale: await getLocale() });

export async function saveCompany(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "nameEn", "nameAr", "legalName", "track", "city", "contactName", "contactEmail", "contactPhone");
  const parsed = companySchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await mySupplier(), v = parsed.data;
  if (!supplier) return { error: "session", values };
  const { error } = await (await db()).rpc("save_application_company", {
    p_supplier: supplier, p_names: { en: v.nameEn, ar: v.nameAr }, p_legal_name: maybe(v.legalName), p_track: maybe(v.track), p_city: maybe(v.city),
    p_contact_name: maybe(v.contactName), p_contact_email: maybe(v.contactEmail), p_contact_phone: maybe(v.contactPhone),
  });
  if (error) return { ...dbFailed("company section", error), values };
  refresh();
  return goTo("/supplier/application");
}

export async function saveProduction(_: FormState, form: FormData): Promise<FormState> {
  const categories = form.getAll("categories").map(String);
  const values = { ...typed(form, "unit", "moqMin", "moqMax", "leadMin", "leadMax", "factoryAddress", "machines", "capacity", "sourcingMethod", "makers"), categories: categories.join(",") };
  const parsed = productionSchema.safeParse({ ...values, categories });
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await mySupplier(), v = parsed.data;
  if (!supplier) return { error: "session", values };
  const { error } = await (await db()).rpc("save_application_production", {
    p_supplier: supplier, p_categories: v.categories, p_unit: v.unit, p_moq_min: maybe(v.moqMin), p_moq_max: maybe(v.moqMax), p_lead_min: maybe(v.leadMin), p_lead_max: maybe(v.leadMax),
    p_factory_address: maybe(v.factoryAddress), p_machines: maybe(v.machines), p_capacity: maybe(v.capacity), p_sourcing_method: maybe(v.sourcingMethod), p_makers: maybe(v.makers),
  });
  if (error) return { ...dbFailed("production section", error), values };
  refresh();
  return goTo("/supplier/application");
}

export async function removeFile(form: FormData) {
  const supplier = await mySupplier(), id = form.get("id"), type = form.get("type") === "photo" ? "photo" : "document";
  if (supplier && isId(id)) {
    const { data: path, error } = await (await db()).rpc("remove_supplier_file", { p_supplier: supplier, p_type: type, p_id: id });
    if (error) console.error("remove file", error.message);
    else if (path) await serviceDb().storage.from(type === "photo" ? "supplier-photos" : "supplier-documents").remove(allCopies(path));
  }
  refresh();
}

export async function sendApplication(): Promise<FormState> {
  const supplier = await mySupplier();
  if (!supplier) return { error: "session" };
  const { error } = await (await db()).rpc("submit_application", { p_supplier: supplier });
  refresh();
  if (error) return dbFailed("send application", error);
  return goTo("/supplier");
}
export async function sendAnswer(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "answer");
  const parsed = answerSchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await mySupplier();
  if (!supplier) return { error: "session", values };
  const { error } = await (await db()).rpc("answer_information_request", { p_supplier: supplier, p_answer: parsed.data.answer });
  refresh();
  if (error) return { ...dbFailed("answer", error), values };
  return goTo("/supplier");
}
export async function startAgain(): Promise<FormState> {
  const supplier = await mySupplier();
  if (!supplier) return { error: "session" };
  const { error } = await (await db()).rpc("reapply", { p_supplier: supplier });
  refresh();
  if (error) return dbFailed("reapply", error);
  return goTo("/supplier/application");
}
export async function bookInterview(_: FormState, form: FormData): Promise<FormState> {
  const supplier = await mySupplier(), slot = form.get("slot");
  if (!supplier) return { error: "session" };
  if (!isId(slot)) return { error: "slotTaken" };
  const { error } = await (await db()).rpc("book_interview", { p_supplier: supplier, p_slot: slot });
  refresh();
  if (error) return dbFailed("book interview", error);
  return goTo("/supplier");
}

/** After approval: the live details stay until an admin accepts the change. */
export async function requestChange(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "legalName", "track", "factoryAddress");
  const parsed = changeSchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supplier = await mySupplier(), v = parsed.data;
  if (!supplier) return { error: "session", values };
  const { data, error } = await (await db()).rpc("save_supplier_details", { p_supplier: supplier, p_legal_name: v.legalName, p_track: v.track, p_factory_address: v.factoryAddress ?? undefined });
  refresh();
  if (error) return { ...dbFailed("change details", error), values };
  return { saved: data === "in_review", values };
}
