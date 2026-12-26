"use server";

import { getLocale } from "next-intl/server";
import { hasLocale } from "next-intl";
import { revalidatePath } from "next/cache";
import { redirect } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import type messages from "../../messages/en.json";
import { withinLimit } from "./rate-limit";
import { safePath } from "./safe-path";
import { db } from "./supabase";
import { companyName, detailsSchema, email as emailSchema, type FieldErrors, fieldErrors, newPassword, signInSchema, signUpSchema, typed } from "./validation";

type ErrorKey = keyof (typeof messages)["errors"];
export type FormState = { error?: ErrorKey; fields?: FieldErrors; values?: Record<string, string>; saved?: boolean };

const failed = (what: string, error: unknown): FormState => {
  console.error(what, error instanceof Error ? error.message : error);
  return { error: "unknown" };
};

export async function signIn(_: FormState, form: FormData): Promise<FormState> {
  const portal = String(form.get("portal"));
  const values = typed(form, "email");
  const parsed = signInSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supabase = await db();
  try {
    if (!(await withinLimit("sign-in", parsed.data.email))) return { error: "tooMany", values };
    const { data, error } = await supabase.auth.signInWithPassword(parsed.data);
    if (error) {
      if (error.code === "email_not_confirmed") return { error: "unconfirmed", values };
      if (error.code === "over_request_rate_limit") return { error: "tooMany", values };
      if (error.code === "invalid_credentials") return { error: "credentials", values };
      return { ...failed("sign-in", error), values };
    }
    if (portal === "admin") {
      const { data: admin } = await supabase.from("admins").select("user_id").eq("user_id", data.user.id).maybeSingle();
      if (!admin) {
        // Same answer as a wrong password, so this page does not reveal who is an admin.
        await supabase.auth.signOut({ scope: "local" });
        return { error: "credentials", values };
      }
    }
  } catch (error) {
    return { ...failed("sign-in", error), values };
  }
  const home = portal === "admin" ? "/admin" : portal === "supplier" ? "/supplier" : "/";
  return redirect({ href: safePath(form.get("next"), home), locale: await getLocale() });
}

export async function signUp(_: FormState, form: FormData): Promise<FormState> {
  const portal = form.get("portal") === "supplier" ? "supplier" : "buyer";
  const locale = await getLocale();
  const values = typed(form, "name", "email", "terms");
  const parsed = signUpSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const { name, email, password } = parsed.data;
  try {
    if (!(await withinLimit("sign-up", email, 5, 20))) return { error: "tooMany", values };
    const supabase = await db();
    const { error } = await supabase.auth.signUp({ email, password, options: { data: { display_name: name, locale, portal, accepted_terms: true } } });
    if (error?.code === "weak_password") return { error: "fields", fields: { password: "password" }, values };
    // "Already registered" gets the same page as success, so nobody can test which emails have accounts.
    if (error && error.code !== "user_already_exists") return { ...failed("sign-up", error), values };
  } catch (error) {
    return { ...failed("sign-up", error), values };
  }
  return redirect({ href: { pathname: "/check-email", query: { from: portal === "supplier" ? "supplier-sign-up" : "sign-up" } }, locale });
}

export async function sendReset(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "email");
  const parsed = emailSchema.safeParse(form.get("email"));
  if (!parsed.success) return { error: "fields", fields: { email: "email" }, values };
  try {
    if (!(await withinLimit("reset", parsed.data, 4, 20))) return { error: "tooMany", values };
    const { error } = await (await db()).auth.resetPasswordForEmail(parsed.data);
    if (error && error.code !== "over_email_send_rate_limit") return { ...failed("reset", error), values };
  } catch (error) {
    return { ...failed("reset", error), values };
  }
  return redirect({ href: { pathname: "/check-email", query: { from: "forgot-password" } }, locale: await getLocale() });
}

/** Runs on a button press, not on opening the link, because mail scanners open links. */
export async function confirmLink(_: FormState, form: FormData): Promise<FormState> {
  const type = form.get("type") === "recovery" ? "recovery" : "email";
  try {
    const { error } = await (await db()).auth.verifyOtp({ type, token_hash: String(form.get("token_hash")) });
    if (error) return { error: "link" };
  } catch (error) {
    return failed("confirm", error);
  }
  const href = type === "recovery" ? "/reset-password" : form.get("portal") === "supplier" ? "/supplier/start" : "/";
  return redirect({ href, locale: await getLocale() });
}

export async function resetPassword(_: FormState, form: FormData): Promise<FormState> {
  const parsed = newPassword.safeParse(form.get("password"));
  if (!parsed.success) return { error: "fields", fields: { password: "password" } };
  const supabase = await db();
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return { error: "link" };
    const { error } = await supabase.auth.updateUser({ password: parsed.data });
    if (error?.code === "same_password") return { error: "samePassword" };
    if (error?.code === "weak_password") return { error: "weakPassword" };
    if (error?.code === "reauthentication_needed") return { error: "link" };
    if (error) return failed("password", error);
    await supabase.auth.signOut({ scope: "others" }); // whoever else was signed in is out
  } catch (error) {
    return failed("password", error);
  }
  return redirect({ href: "/account", locale: await getLocale() });
}

export async function signOut() {
  await (await db()).auth.signOut({ scope: "local" });
  redirect({ href: "/", locale: await getLocale() });
}

export async function acceptTerms(_: FormState, form: FormData): Promise<FormState> {
  const locale = await getLocale();
  const { error } = await (await db()).rpc("accept_terms", { p_locale: locale });
  if (error) return error.code === "42501" ? { error: "session" } : failed("terms", error);
  return redirect({ href: safePath(form.get("next"), "/account"), locale });
}

export async function saveDetails(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "name", "company", "phone", "locale");
  const parsed = detailsSchema.safeParse(values);
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { error: "session", values };
  const { name, company, phone, locale } = parsed.data;
  const { error } = await supabase.from("profiles").update({ display_name: name, company_name: company, phone, locale }).eq("id", user.id);
  if (error) return { ...failed("details", error), values };
  // Login emails read the language from here.
  if (hasLocale(routing.locales, locale) && user.user_metadata.locale !== locale) {
    const result = await supabase.auth.updateUser({ data: { locale } });
    if (result.error) return { ...failed("details", result.error), values };
  }
  revalidatePath("/[locale]/account", "page");
  return { saved: true, values };
}

export async function requestDeletion(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "reason");
  if (values.reason!.length > 1000) return { error: "fields", fields: { reason: "reason" }, values };
  const { error } = await (await db()).rpc("request_account_deletion", { p_reason: values.reason });
  if (error) return error.code === "42501" ? { error: "session", values } : { ...failed("deletion", error), values };
  revalidatePath("/[locale]/account", "page");
  return {};
}
export async function cancelDeletion(): Promise<FormState> {
  const { error } = await (await db()).rpc("cancel_account_deletion");
  if (error) return failed("deletion", error);
  revalidatePath("/[locale]/account", "page");
  return {};
}

export async function createCompany(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "company");
  const parsed = companyName.safeParse(form.get("company"));
  if (!parsed.success) return { error: "fields", fields: { company: "company" }, values };
  const locale = await getLocale();
  const { error } = await (await db()).rpc("create_supplier_company", { p_display_name: parsed.data, p_locale: locale });
  if (error?.message === "already_has_company") return { error: "hasCompany", values };
  if (error) return error.code === "42501" ? { error: "session", values } : { ...failed("company", error), values };
  return redirect({ href: "/supplier", locale });
}
