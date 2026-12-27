import { createClient } from "@supabase/supabase-js";
import { supabaseKey, supabaseUrl } from "@/lib/env";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";
/** Tells an open page that something changed: ids only, never text. The page then asks for it as usual.
    The server listens with the person's own session, because scripts in the page cannot read it. The database lets a person hear only their own channel. */
export async function GET(request: Request) {
  const supabase = await db();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: { session } } = user ? await supabase.auth.getSession() : { data: { session: null } };
  if (!user || !session) return new Response(null, { status: 401 });
  const listener = createClient(supabaseUrl(), supabaseKey(), { accessToken: async () => session.access_token });
  await listener.realtime.setAuth(); // before joining, or the first try goes out as a visitor and is refused
  const text = new TextEncoder();
  let end = () => {};
  const stream = new ReadableStream<Uint8Array>({
    start(out) {
      const send = (line: string) => { try { out.enqueue(text.encode(line)); } catch { end(); } };
      const beat = setInterval(() => send(": still here\n\n"), 25_000);
      // The page connects again by itself, with a fresh session.
      const stop = setTimeout(() => end(), Math.max(5_000, Math.min(50 * 60_000, (session.expires_at ?? 0) * 1000 - Date.now() - 30_000)));
      end = () => { end = () => {}; clearInterval(beat); clearTimeout(stop); void listener.removeAllChannels(); listener.realtime.disconnect(); try { out.close(); } catch { /* the page left first */ } };
      listener.channel(`user:${user.id}`, { config: { private: true } })
        .on("broadcast", { event: "change" }, ({ payload }) => send(`data: ${JSON.stringify(payload)}\n\n`))
        .subscribe((status) => {
          if (status === "SUBSCRIBED") send("event: ready\ndata: {}\n\n");
          else { if (status !== "CLOSED") console.error("live", status); end(); }
        });
      request.signal.addEventListener("abort", () => end());
    },
    cancel() { end(); },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform", "X-Accel-Buffering": "no" } });
}
