import { z } from "zod";

// Messages are keys in messages/*.json under "validation".
const optional = (schema: z.ZodType<string>) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v : null), schema.nullable());

/** Arabic keyboards type ٠-٩ and a different thousands mark. */
export const westernDigits = (v: string) => v.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
const phone = optional(z.string().trim().transform(westernDigits).pipe(z.string().regex(/^\+?[0-9 ()-]{6,24}$/, "phone")));
const text = (max: number) => optional(z.string().trim().max(max, "text"));
const whole = (min: number, max: number, message: string) => z.preprocess(
  (v) => (typeof v === "string" && v.trim() ? westernDigits(v).replace(/[\s,٬]/g, "") : null),
  z.string().regex(/^\d{1,9}$/, message).transform(Number).refine((n) => n >= min && n <= max, message).nullable());
const required = (max: number, message: string) => z.string().trim().min(1, message).max(max, message);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "date").refine((v) => !Number.isNaN(Date.parse(v)), "date");
const track = z.enum(["own_factory", "without_factory"], "choose");
const orNull = <T extends z.ZodType>(schema: T) => z.preprocess((v) => v || null, schema.nullable());

export const email = z.string().trim().max(254, "email").pipe(z.email("email"));
export const newPassword = z.string().min(10, "password").refine((v) => new TextEncoder().encode(v).length <= 72, "password");
export const displayName = z.string().trim().min(1, "name").max(80, "name");
export const companyName = z.string().trim().min(1, "company").max(120, "company");

export const signInSchema = z.object({ email, password: z.string().min(1, "passwordRequired").max(200, "passwordRequired") });
export const signUpSchema = z.object({ name: displayName, email, password: newPassword, terms: z.literal("on", "terms") });
export const detailsSchema = z.object({
  name: displayName,
  company: optional(z.string().trim().max(120, "company")),
  phone,
  locale: z.enum(["en", "ar"]),
});

// The application saves half-finished answers. The database lists what is missing before it can be sent.
export const companySchema = z.object({
  nameEn: optional(z.string().trim().max(120, "company")), nameAr: optional(z.string().trim().max(120, "company")),
  legalName: text(200), track: orNull(track), city: orNull(z.uuid("choose")),
  contactName: optional(z.string().trim().max(80, "name")), contactEmail: optional(email as unknown as z.ZodType<string>), contactPhone: phone,
}).refine((v) => v.nameEn ?? v.nameAr, { path: ["nameEn"], message: "nameEither" });
export const productionSchema = z.object({
  categories: z.array(z.uuid()).max(100), unit: z.string().regex(/^[a-z_]+$/, "choose"),
  moqMin: whole(1, 100_000_000, "number"), moqMax: whole(1, 100_000_000, "number"),
  leadMin: whole(1, 730, "days"), leadMax: whole(1, 730, "days"),
  factoryAddress: text(500), machines: text(2000), capacity: whole(1, 100_000_000, "number"), sourcingMethod: text(2000), makers: text(2000),
}).refine((v) => !v.moqMin || !v.moqMax || v.moqMax >= v.moqMin, { path: ["moqMax"], message: "range" })
  .refine((v) => !v.leadMin || !v.leadMax || v.leadMax >= v.leadMin, { path: ["leadMax"], message: "range" });
export const changeSchema = z.object({ legalName: required(200, "text"), track, factoryAddress: text(500) })
  .refine((v) => v.track !== "own_factory" || v.factoryAddress, { path: ["factoryAddress"], message: "address" });

export const answerSchema = z.object({ answer: z.string().trim().max(2000, "message") });
export const messageSchema = z.object({ message: required(2000, "message") });
export const noteSchema = z.object({ note: required(4000, "note") });
export const checkSchema = z.object({ checkedOn: day, note: required(4000, "note") });
export const approveSchema = z.object({ recheckOn: orNull(day) });
export const rejectSchema = z.object({ reason: required(2000, "reasonRequired"), reapplyOn: day });
export const reasonSchema = z.object({ reason: required(1000, "reasonRequired") });
export const recheckSchema = z.object({ checkedOn: day, recheckOn: orNull(day) });
export const slotsSchema = z.object({
  day, time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "time"),
  count: whole(1, 20, "slotCount").refine((n) => n !== null, "slotCount"), minutes: whole(10, 240, "minutes").refine((n) => n !== null, "minutes"),
  method: z.enum(["call", "video", "visit"], "choose"), place: required(500, "place"),
});

const money = z.preprocess((v) => (typeof v === "string" && v.trim() ? westernDigits(v).replace(/[\s,٬]/g, "").replace("٫", ".") : null),
  z.string().regex(/^\d{1,9}(\.\d{1,2})?$/, "price").transform(Number).refine((n) => n > 0, "price").nullable());
export const productSchema = z.object({
  nameEn: optional(z.string().trim().max(160, "productName")), nameAr: optional(z.string().trim().max(160, "productName")),
  descriptionEn: text(6000), descriptionAr: text(6000), category: z.uuid("choose"), moq: whole(1, 100_000_000, "number"), unit: z.string().regex(/^[a-z_]+$/, "choose"),
  priceMin: money, priceMax: money, currency: z.enum(["EGP", "USD"], "choose"), leadMin: whole(1, 730, "days"), leadMax: whole(1, 730, "days"), deliveryMin: whole(1, 730, "days"), deliveryMax: whole(1, 730, "days"),
}).refine((v) => v.nameEn ?? v.nameAr, { path: ["nameEn"], message: "productNameEither" })
  .refine((v) => !v.priceMax || v.priceMin, { path: ["priceMin"], message: "priceFrom" })
  .refine((v) => !v.priceMin || !v.priceMax || v.priceMax >= v.priceMin, { path: ["priceMax"], message: "range" })
  .refine((v) => !v.leadMax || v.leadMin, { path: ["leadMin"], message: "days" })
  .refine((v) => !v.leadMin || !v.leadMax || v.leadMax >= v.leadMin, { path: ["leadMax"], message: "range" })
  .refine((v) => !(v.deliveryMin || v.deliveryMax) || v.leadMin || v.leadMax, { path: ["leadMin"], message: "leadFirst" })
  .refine((v) => !v.deliveryMax || v.deliveryMin, { path: ["deliveryMin"], message: "days" })
  .refine((v) => !v.deliveryMin || !v.deliveryMax || v.deliveryMax >= v.deliveryMin, { path: ["deliveryMax"], message: "range" });
export const aboutSchema = z.object({ aboutEn: text(4000), aboutAr: text(4000) });
export const planSchema = z.object({ kind: z.enum(["trial", "active"], "choose"), until: day });
export const claimSchema = z.object({ reference: optional(z.string().trim().max(120, "reference")) });
export const paymentSchema = z.object({ months: whole(1, 24, "months").refine((n) => n !== null, "months"), amount: money.refine((n) => n !== null, "price"), currency: z.string().regex(/^[A-Z]{3}$/, "choose"), reference: claimSchema.shape.reference });
export const planSettingsSchema = z.object({
  price: money, currency: z.string().regex(/^[A-Z]{3}$/, "choose"), freeDays: whole(0, 730, "freeDays").refine((n) => n !== null, "freeDays"), graceDays: whole(0, 60, "graceDays").refine((n) => n !== null, "graceDays"),
  payEn: text(3000), payAr: text(3000),
});
export const categorySchema = z.object({
  nameEn: required(80, "categoryName"), nameAr: required(80, "categoryName"), slug: z.string().trim().toLowerCase().max(60, "slug").regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "slug"),
  parent: orNull(z.uuid("choose")), terms: z.string().trim().max(500, "text"), order: whole(0, 9999, "number"),
});

export const requestSchema = z.object({
  product: required(200, "requestProduct"), category: orNull(z.uuid("choose")), details: text(4000), quantity: whole(1, 100_000_000, "number"), unit: z.string().regex(/^[a-z_]+$/, "choose"),
  budget: money, currency: z.enum(["EGP", "USD"], "choose"), neededBy: orNull(day.refine((v) => v >= new Date(Date.now() - 86_400_000).toISOString().slice(0, 10), "dateFuture")),
});
export const messageMax = 4000;
export const reportSchema = z.object({ reason: z.enum(["spam", "abuse", "fraud", "other"], "choose"), details: text(2000) });

export type FieldErrors = Record<string, string>;
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}
/** Text fields to show again after a failed form. Passwords never travel back. */
export function typed(form: FormData, ...names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((n) => [n, String(form.get(n) ?? "").slice(0, 8000)]));
}
