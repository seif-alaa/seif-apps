"use server";

import { getLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { dbFailed, failed, type FormState, refresh } from "./action-result";
import { siteUrl } from "./env";
import { currentProvider, providerNamed, receive } from "./payments";
import { withinLimit } from "./rate-limit";
import { getSession } from "./session";
import { db, serviceDb } from "./supabase";
import { testMessage } from "./test-payments";
import { claimSchema, fieldErrors, typed } from "./validation";

/** The owner of a company. The database checks again. */
async function owner() {
  const session = await getSession();
  return session?.membership?.role === "owner" ? { user: session.id, supplier: session.membership.supplier_id } : null;
}
const returnUrl = async () => `${siteUrl()}/${await getLocale()}/supplier/plan?back=1`;
/** The company's subscription at a provider, read with the person's own rights. */
async function online(supplier: string) {
  const { data, error } = await (await db()).from("supplier_subscriptions").select("provider, provider_ref, status, current_period_end, price, currency_code").eq("supplier_id", supplier).maybeSingle();
  if (error) throw error;
  const provider = data?.provider ? providerNamed(data.provider) : null;
  return data?.provider && data.provider_ref && provider ? { ...data, name: data.provider, ref: data.provider_ref, provider } : null;
}

export async function claimPaid(_: FormState, form: FormData): Promise<FormState> {
  const values = typed(form, "reference"), parsed = claimSchema.safeParse(values), me = await owner();
  if (!me) return { error: "session", values };
  if (!parsed.success) return { error: "fields", fields: fieldErrors(parsed.error), values };
  const { error } = await (await db()).rpc("claim_offline_payment", { p_supplier: me.supplier, p_reference: parsed.data.reference ?? "" });
  refresh();
  return error ? { ...dbFailed("claim payment", error), values } : { saved: true, done: Date.now() };
}
export async function payOnline(): Promise<FormState> {
  const me = await owner(), now = currentProvider();
  if (!me) return { error: "session" };
  if (!now) return { error: "planUnavailable" };
  if (!(await withinLimit("pay", me.supplier, 20, 60))) return { error: "tooMany" };
  const { data, error } = await serviceDb().rpc("start_online_payment", { p_supplier: me.supplier, p_user: me.user, p_provider: now.name });
  if (error) { refresh(); return dbFailed("start payment", error); }
  const order = data as { payment: string; amount: number; currency: string; renewsOn: string };
  let page: string;
  try { page = await now.provider.start({ ...order, locale: await getLocale(), returnUrl: await returnUrl() }); } catch (e) { return failed("payment page", e); }
  return redirect(page);
}
export async function managePayment(): Promise<FormState> {
  const me = await owner(), sub = me && (await online(me.supplier));
  if (!sub) return { error: me ? "wrongStage" : "session" };
  let page: string;
  try { page = await sub.provider.manage(sub.ref, await getLocale(), await returnUrl()); } catch (e) { return failed("payment page", e); }
  return redirect(page);
}
/** The provider first. If our own note fails after that, the provider's message brings us in line. */
export async function setRenewal(_: FormState, form: FormData): Promise<FormState> {
  const renew = form.get("renew") === "yes", me = await owner(), sub = me && (await online(me.supplier));
  if (!sub) return { error: me ? "wrongStage" : "session" };
  try { await sub.provider.setRenewal(sub.ref, renew); } catch (e) { return failed("renewal", e); }
  const { error } = await serviceDb().rpc("set_plan_renewal", { p_supplier: me.supplier, p_user: me.user, p_renew: renew });
  refresh();
  return error ? dbFailed("renewal", error) : { saved: true, done: Date.now() };
}

/** The buttons of the test provider's page. Outside this computer the provider does not exist and nothing happens. */
export async function sendTestEvent(_: FormState, form: FormData): Promise<FormState> {
  const me = await owner(), kind = form.get("kind"), payment = form.get("payment");
  if (!me) return { error: "session" };
  if (!providerNamed("test") || (kind !== "paid" && kind !== "failed" && kind !== "ended")) return { error: "notAllowed" };
  const month = (from: Date) => { const d = new Date(from); d.setUTCMonth(d.getUTCMonth() + 1); return d.toISOString(); };
  let message;
  if (typeof payment === "string" && payment) {
    const { data } = await (await db()).from("subscription_payments").select("id, amount, currency_code").eq("id", payment).eq("supplier_id", me.supplier).eq("provider", "test").maybeSingle();
    if (!data) return { error: "wrongStage" };
    message = testMessage({ kind, ref: `test_${data.id}`, payment: data.id, amount: data.amount, currency: data.currency_code });
  } else {
    const sub = await online(me.supplier);
    if (sub?.name !== "test") return { error: "wrongStage" };
    message = testMessage({ kind, ref: sub.ref, amount: sub.price ?? undefined, currency: sub.currency_code ?? undefined, until: month(new Date(Math.max(Date.now(), Date.parse(sub.current_period_end)))) });
  }
  const { status } = await receive("test", message.headers, message.body);
  if (status !== 200) return { error: "unknown" };
  refresh();
  const back = String(form.get("back") ?? "");
  return redirect(/^\/(en|ar)\/supplier\/plan(\?back=1)?$/.test(back) ? back : `/${await getLocale()}/supplier/plan`);
}
