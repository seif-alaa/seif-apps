import "server-only";
import { siteUrl } from "./env";
import { serviceDb } from "./supabase";
import { testProvider } from "./test-payments";

/** What a provider told us, after its signature was checked. The id is the provider's own, so a repeated message counts once. */
export type PaymentEvent = {
  id: string; kind: "paid" | "failed" | "ended"; at: string;
  /** The provider's name for the subscription, the same in every message about it. */
  ref: string;
  /** Only for the first payment: the id start() was given. */
  payment?: string;
  amount?: number; currency?: string;
  /** Paid until. Needed for a renewal. */
  until?: string;
};
/**
 * One way to pay online. The person types card details on the provider's own page, never on ours, and nothing here has a place for them.
 * A new provider: write one of these, add it to the list below, set PAYMENT_PROVIDER, and point its messages to /api/payments/<name>.
 */
export type PaymentProvider = {
  /** Begins a monthly subscription and returns the address of the provider's page. renewsOn: when the second payment is due. */
  start: (order: { payment: string; amount: number; currency: string; renewsOn: string; locale: string; returnUrl: string }) => Promise<string>;
  /** The provider's page where the person changes how they pay. */
  manage: (ref: string, locale: string, returnUrl: string) => Promise<string>;
  /** Stops or continues the monthly renewal. Doing it twice must be harmless. */
  setRenewal: (ref: string, renew: boolean) => Promise<void>;
  /** Checks the signature of a message and translates it. Throws if it is not genuine, null if it does not matter to us. */
  readEvent: (headers: Headers, body: string) => Promise<PaymentEvent | null>;
};

const providers: Record<string, PaymentProvider | undefined> = { test: testProvider };
/** The test provider moves no money, so it works on this computer only. */
const allowed = (name: string) => name !== "test" || ["localhost", "127.0.0.1"].includes(new URL(siteUrl()).hostname);
export const providerNamed = (name: string) => (allowed(name) ? (providers[name] ?? null) : null);
/** The one new subscriptions use, or null: then people pay outside the site. */
export function currentProvider() {
  const name = process.env.PAYMENT_PROVIDER, provider = name ? providerNamed(name) : null;
  return name && provider ? { name, provider } : null;
}

/** A message from a provider. An error answer makes the provider send it again later. */
export async function receive(name: string, headers: Headers, body: string): Promise<{ status: number; result: string }> {
  const provider = providerNamed(name);
  if (!provider) return { status: 404, result: "unknown_provider" };
  let event: PaymentEvent | null;
  try {
    event = await provider.readEvent(headers, body);
  } catch (error) {
    console.error("payment message refused", name, error instanceof Error ? error.message : error);
    return { status: 400, result: "refused" };
  }
  if (!event) return { status: 200, result: "ignored" };
  const { data, error } = await serviceDb().rpc("apply_payment_event", {
    p_provider: name, p_event: event.id, p_kind: event.kind, p_ref: event.ref, p_at: event.at, p_payment: event.payment, p_amount: event.amount, p_currency: event.currency, p_until: event.until,
  });
  if (error) {
    // Ids only. Somebody has to look at these: money may have moved.
    console.error("payment message failed", name, event.id, event.kind, error.message);
    return { status: 500, result: "failed" };
  }
  return { status: 200, result: data };
}
