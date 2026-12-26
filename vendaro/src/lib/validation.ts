import { z } from "zod";

// Messages are keys in messages/*.json under "validation".
const optional = (schema: z.ZodType<string>) => z.preprocess((v) => (typeof v === "string" && v.trim() ? v : null), schema.nullable());

export const email = z.string().trim().max(254, "email").pipe(z.email("email"));
export const newPassword = z.string().min(10, "password").refine((v) => new TextEncoder().encode(v).length <= 72, "password");
export const displayName = z.string().trim().min(1, "name").max(80, "name");
export const companyName = z.string().trim().min(1, "company").max(120, "company");

export const signInSchema = z.object({ email, password: z.string().min(1, "passwordRequired").max(200, "passwordRequired") });
export const signUpSchema = z.object({ name: displayName, email, password: newPassword, terms: z.literal("on", "terms") });
export const detailsSchema = z.object({
  name: displayName,
  company: optional(z.string().trim().max(120, "company")),
  phone: optional(z.string().trim().regex(/^\+?[0-9 ()-]{6,24}$/, "phone")),
  locale: z.enum(["en", "ar"]),
});

export type FieldErrors = Record<string, string>;
export function fieldErrors(error: z.ZodError): FieldErrors {
  const out: FieldErrors = {};
  for (const issue of error.issues) out[String(issue.path[0])] ??= issue.message;
  return out;
}
/** Text fields to show again after a failed form. Passwords never travel back. */
export function typed(form: FormData, ...names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((n) => [n, String(form.get(n) ?? "").slice(0, 5000)]));
}
