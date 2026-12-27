import "server-only";
import { revalidatePath } from "next/cache";
import type messages from "../../messages/en.json";
import type { FieldErrors } from "./validation";

export type ErrorKey = keyof (typeof messages)["errors"];
/** done: a new number empties the form after success. */
export type FormState = { error?: ErrorKey; fields?: FieldErrors; values?: Record<string, string>; saved?: boolean; done?: number };

export const failed = (what: string, error: unknown): FormState => {
  console.error(what, error instanceof Error ? error.message : error);
  return { error: "unknown" };
};

// Names raised by the database functions.
const known: Record<string, ErrorKey> = {
  not_allowed: "notAllowed", not_editable: "notEditable", wrong_stage: "wrongStage", not_pending: "wrongStage", incomplete: "incomplete",
  too_many_files: "tooManyFiles", slot_taken: "slotTaken", interview_started: "interviewStarted", already_asked: "alreadyAsked",
  waiting_for_supplier: "waiting", bad_date: "badDate", checks_missing: "checksMissing", too_early: "tooEarly", in_the_past: "inThePast",
  not_approved: "notApproved", too_many_products: "tooManyProducts", moq_required: "moqRequired", hidden_by_admin: "hiddenByAdmin", slug_taken: "slugTaken", bad_parent: "badParent",
  conversation_read_only: "readOnly", supplier_unavailable: "supplierGone", already_reported: "alreadyReported", not_reported: "notReported", request_closed: "requestClosed", too_many_requests: "tooManyRequests",
  plan_unavailable: "planUnavailable", plan_suspended: "notApproved", paid_online: "paidOnline", card_number: "cardNumber", already_claimed: "alreadyClaimed", claim_open: "claimOpen",
  is_admin: "isAdmin",
};
export const dbFailed = (what: string, error: { message: string }): FormState => (known[error.message] ? { error: known[error.message] } : failed(what, error));

/** Every open page of the site reads fresh data on its next render. */
export const refresh = () => revalidatePath("/", "layout");
