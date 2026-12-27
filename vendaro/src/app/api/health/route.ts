import { serviceDb } from "@/lib/supabase";
export const dynamic = "force-dynamic";
/** For the host and an uptime monitor: 200 when the site can reach its database. Says nothing else. */
export async function GET() {
  const { error } = await serviceDb().from("languages").select("code").limit(1).then((r) => r, (e: unknown) => ({ error: e }));
  if (error) console.error("health", error instanceof Error ? error.message : (error as { message?: string }).message);
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
