import "server-only";
import { channels, type Outgoing } from "./channels";
import { serviceDb } from "./supabase";

/** Sends what is due on every channel. Several servers can run this at once: the database hands each delivery to one of them. */
export async function sendDue() {
  const db = serviceDb();
  for (const [name, channel] of Object.entries(channels)) {
    if (!channel.ready()) continue;
    const { data, error } = await db.rpc("claim_deliveries", { p_channel: name, p_limit: 20 });
    if (error) throw new Error(error.message);
    await Promise.all(data.map(async (d) => {
      const problem = await channel.send({ address: d.address, locale: d.locale === "ar" ? "ar" : "en", notification: d.notification } as unknown as Outgoing).then(() => undefined, (e: unknown) => (e instanceof Error ? e.message : String(e)));
      if (problem) console.error("deliver", name, problem);
      const done = await db.rpc("finish_delivery", { p_id: d.id, p_error: problem });
      if (done.error) console.error("deliver", done.error.message);
    }));
  }
}
/** Texts of visitors who never came back. */
async function tidy() {
  const { error } = await serviceDb().from("visitor_drafts").delete().lt("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString());
  if (error) throw new Error(error.message);
}

const repeat = (what: string, run: () => Promise<void>, seconds: number) => {
  const next = () => setTimeout(() => run().catch((e: unknown) => console.error(what, e instanceof Error ? e.message : e)).finally(next), seconds * 1000).unref();
  next();
};
export function startJobs() {
  if (!Object.values(channels).some((c) => c.ready())) console.warn("Emails are off: set SMTP_URL and EMAIL_FROM.");
  repeat("deliver", sendDue, 10);
  repeat("tidy", tidy, 3600);
}
