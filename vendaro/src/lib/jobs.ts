import "server-only";
import { channels, type Outgoing } from "./channels";
import { providerNamed } from "./payments";
import { serviceDb } from "./supabase";

/** Sends what is due on every channel. Several servers can run this at once: the database hands each delivery to one of them. */
export async function sendDue() {
  const db = serviceDb();
  for (const [name, channel] of Object.entries(channels)) {
    if (!channel.ready()) continue;
    const { data, error } = await db.rpc("claim_deliveries", { p_channel: name, p_limit: 20 });
    if (error) throw new Error(error.message);
    // People at the same time, but each person's messages one after the other, oldest first, so news never arrives backwards.
    await Promise.all(Object.values(Object.groupBy(data, (d) => d.address)).map(async (list) => {
      for (const d of list!) {
        const problem = await channel.send({ address: d.address, locale: d.locale === "ar" ? "ar" : "en", notification: d.notification } as unknown as Outgoing).then(() => undefined, (e: unknown) => (e instanceof Error ? e.message : String(e)));
        if (problem) console.error("deliver", name, problem);
        const done = await db.rpc("finish_delivery", { p_id: d.id, p_error: problem });
        if (done.error) console.error("deliver", done.error.message);
      }
    }));
  }
}
/** Reminders, ended plans, and subscriptions the provider must stop. Who is public never waits for this: the dates decide. */
async function plans() {
  const db = serviceDb(), { data, error } = await db.rpc("run_plan_jobs");
  if (error) throw new Error(error.message);
  for (const s of data) {
    const provider = providerNamed(s.provider);
    if (!provider) { console.error("plans: no provider", s.provider); continue; }
    try {
      await provider.setRenewal(s.provider_ref, false);
      const done = await db.rpc("provider_stopped", { p_provider: s.provider, p_ref: s.provider_ref });
      if (done.error) throw new Error(done.error.message);
    } catch (e) { console.error("plans: stop", s.provider, e instanceof Error ? e.message : e); } // tried again next time
  }
}
/** Texts of visitors who never came back. */
async function tidy() {
  const { error } = await serviceDb().from("visitor_drafts").delete().lt("created_at", new Date(Date.now() - 7 * 86_400_000).toISOString());
  if (error) throw new Error(error.message);
}

/** Files whose rows are gone. A file that fails is tried again next time. */
async function files() {
  const db = serviceDb(), { data, error } = await db.rpc("files_to_remove");
  if (error) throw new Error(error.message);
  for (const [bucket, list] of Object.entries(Object.groupBy(data, (f) => f.bucket))) {
    const paths = list!.map((f) => f.path), gone = await db.storage.from(bucket).remove(paths);
    if (gone.error) { console.error("remove files", bucket, gone.error.message); continue; }
    const done = await db.rpc("files_removed", { p_bucket: bucket, p_paths: paths });
    if (done.error) throw new Error(done.error.message);
  }
}

const repeat = (what: string, run: () => Promise<void>, seconds: number) => {
  const next = () => setTimeout(() => run().catch((e: unknown) => console.error(what, e instanceof Error ? e.message : e)).finally(next), seconds * 1000).unref();
  next();
};
export function startJobs() {
  if (!Object.values(channels).some((c) => c.ready())) console.warn("Emails are off: set SMTP_URL and EMAIL_FROM.");
  repeat("deliver", sendDue, 10);
  repeat("plans", plans, 60);
  repeat("files", files, 20);
  repeat("tidy", tidy, 3600);
}
