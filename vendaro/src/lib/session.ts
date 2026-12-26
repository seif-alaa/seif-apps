import "server-only";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { redirect } from "@/i18n/navigation";
import { db } from "./supabase";

/** The signed-in person, checked with the login server, or null. Once per request. */
export const getSession = cache(async () => {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const [profile, membership, admin, terms] = await Promise.all([
    supabase.from("profiles").select("display_name, company_name, phone, locale").eq("id", user.id).single(),
    supabase.from("supplier_members").select("supplier_id, role").eq("user_id", user.id).order("created_at").limit(1).maybeSingle(),
    supabase.from("admins").select("user_id").eq("user_id", user.id).maybeSingle(),
    supabase.rpc("has_accepted_terms"),
  ]);
  const error = profile.error ?? membership.error ?? admin.error ?? terms.error;
  if (error) throw error;
  return { id: user.id, email: user.email ?? "", profile: profile.data!, membership: membership.data, isAdmin: !!admin.data, acceptedTerms: terms.data === true };
});

type Portal = "buyer" | "supplier" | "admin";
const signIn: Record<Portal, string> = { buyer: "/sign-in", supplier: "/supplier/sign-in", admin: "/admin/sign-in" };

/** Guards a page. The database checks again on every query. */
export async function requireSession(portal: Portal, path: string) {
  const [session, locale] = await Promise.all([getSession(), getLocale()]);
  if (!session) return redirect({ href: { pathname: signIn[portal], query: { next: path } }, locale });
  if (portal === "admin" && !session.isAdmin) notFound(); // say nothing about what is here
  if (!session.acceptedTerms) return redirect({ href: { pathname: "/accept-terms", query: { next: path } }, locale });
  return session;
}
export async function requireSupplier(path: string) {
  const session = await requireSession("supplier", path);
  if (!session.membership) return redirect({ href: "/supplier/start", locale: await getLocale() });
  return { ...session, membership: session.membership };
}
