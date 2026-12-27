import "server-only";
import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import type { PaymentEvent, PaymentProvider } from "./payments";

// Stands in for a real provider on this computer. Its page is /test-payment, its messages are signed and arrive like real ones.
const sign = (body: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(`test-payment:${body}`).digest();
const back = (url: string) => new URL(url).pathname + new URL(url).search;

export const testProvider: PaymentProvider = {
  start: async (o) => `/${o.locale}/test-payment?${new URLSearchParams({ payment: o.payment, back: back(o.returnUrl) })}`,
  manage: async (_ref, locale, returnUrl) => `/${locale}/test-payment?${new URLSearchParams({ back: back(returnUrl) })}`,
  setRenewal: async () => {},
  async readEvent(headers, body) {
    const given = Buffer.from(headers.get("x-test-signature") ?? "", "hex"), wanted = sign(body);
    if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) throw new Error("bad signature");
    return JSON.parse(body) as PaymentEvent;
  },
};
/** A message as the test provider would send it. */
export function testMessage(event: Omit<PaymentEvent, "id" | "at">) {
  const body = JSON.stringify({ ...event, id: randomUUID(), at: new Date().toISOString() });
  return { headers: new Headers({ "x-test-signature": sign(body).toString("hex") }), body };
}
