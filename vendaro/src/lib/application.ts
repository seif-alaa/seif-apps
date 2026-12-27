import "server-only";
import { cache } from "react";
import { db } from "./supabase";

export type Stage = "draft" | "applied" | "interview" | "quality_check" | "approved" | "rejected";

/** Everything about one application that the signed-in person may see: the newest of a supplier, or one by id. */
export const loadApplication = cache(async (by: "supplier" | "application", id: string) => {
  const supabase = await db();
  const found = await supabase.from("applications").select("*").eq(by === "supplier" ? "supplier_id" : "id", id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (found.error) throw found.error;
  if (!found.data) return null;
  const application = { ...found.data, status: found.data.status as Stage };
  const supplierId = application.supplier_id;
  const [supplier, texts, details, categories, photos, documents, checks, state, requests, bookings, events] = await Promise.all([
    supabase.from("suppliers").select("track, is_demo, cities(id, names)").eq("id", supplierId).single(),
    supabase.from("supplier_texts").select("locale, display_name").eq("supplier_id", supplierId),
    supabase.from("supplier_private").select("*").eq("supplier_id", supplierId).maybeSingle(),
    supabase.from("supplier_categories").select("categories(id, names)").eq("supplier_id", supplierId),
    supabase.from("supplier_photos").select("id, kind").eq("supplier_id", supplierId).order("uploaded_at"),
    supabase.from("supplier_documents").select("id, kind, status, uploaded_at").eq("supplier_id", supplierId).in("status", ["current", "pending"]).order("uploaded_at"),
    supabase.from("supplier_verifications").select("interview_passed_on, quality_passed_on, last_checked_on").eq("supplier_id", supplierId).single(),
    supabase.from("supplier_state").select("approved_at, suspended_at, suspended_reason, recheck_on").eq("supplier_id", supplierId).single(),
    supabase.from("information_requests").select("id, message, answer, created_at, answered_at").eq("application_id", application.id).order("created_at", { ascending: false }),
    supabase.from("interview_bookings").select("interview_slots(id, starts_at, minutes, method, place)").eq("application_id", application.id).is("cancelled_at", null),
    supabase.from("application_events").select("id, kind, created_at").eq("application_id", application.id).order("id", { ascending: false }),
  ]);
  const error = [supplier, texts, details, categories, photos, documents, checks, state, requests, bookings, events].find((r) => r.error)?.error;
  if (error) throw error;
  return {
    application, supplierId, track: supplier.data!.track, isDemo: supplier.data!.is_demo, city: supplier.data!.cities, texts: texts.data!, details: details.data,
    categories: categories.data!.map((c) => c.categories), photos: photos.data!, documents: documents.data!, checks: checks.data!, state: state.data!,
    requests: requests.data!, openRequest: requests.data!.find((r) => !r.answered_at), interview: bookings.data![0]?.interview_slots ?? null, events: events.data!,
  };
});
export type Loaded = NonNullable<Awaited<ReturnType<typeof loadApplication>>>;
export const canEdit = (a: Loaded) => a.application.status === "draft" || (!!a.openRequest && !["approved", "rejected"].includes(a.application.status));

export async function missingAnswers(supplierId: string) {
  const { data, error } = await (await db()).rpc("application_missing", { p_supplier: supplierId });
  if (error) throw error;
  return data ?? [];
}
