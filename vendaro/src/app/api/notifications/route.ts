import { isId } from "@/lib/names";
import { db } from "@/lib/supabase";
/** One notification was opened. */
export async function POST(request: Request) {
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return new Response(null, { status: 403 });
  const id = await request.text();
  if (!isId(id)) return new Response(null, { status: 400 });
  const { error } = await (await db()).rpc("mark_notifications_read", { p_id: id });
  return new Response(null, { status: error ? 500 : 204 });
}
