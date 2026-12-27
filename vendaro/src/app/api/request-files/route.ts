import { type FileError, maxBytes, prepare, shownName } from "@/lib/files";
import { isId } from "@/lib/names";
import { withinLimit } from "@/lib/rate-limit";
import { db, serviceDb } from "@/lib/supabase";

const no = (error: FileError, status = 400) => Response.json({ error }, { status });
/** One file for a sourcing request of the signed-in person. */
export async function POST(request: Request) {
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return no("unknown", 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes + 100_000) return no("size", 413);
  try {
    const supabase = await db();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return no("closed", 401);
    if (!(await withinLimit("upload", user.id, 80, 200))) return no("tooMany", 429);
    const form = await request.formData().catch(() => null), file = form?.get("file"), id = form?.get("request");
    if (!(file instanceof File) || !isId(id)) return no("broken");
    const own = await supabase.from("sourcing_requests").select("id").eq("id", id).eq("buyer_id", user.id).neq("status", "closed").maybeSingle();
    if (own.error) throw own.error;
    if (!own.data) return no("closed", 403);
    const ready = await prepare(Buffer.from(await file.arrayBuffer()), true);
    if ("error" in ready) return no(ready.error);
    const { name, body } = ready.files[0]!, path = `${id}/${name}`, bucket = serviceDb().storage.from("request-files");
    const stored = await bucket.upload(path, body, { contentType: ready.type });
    if (stored.error) throw stored.error;
    const { error } = await supabase.rpc("add_request_file", { p_request: id, p_path: path, p_name: shownName(file.name, ready.type), p_type: ready.type });
    if (error) {
      await bucket.remove([path]);
      if (error.message === "too_many_files") return no("limit", 409);
      if (error.message === "not_allowed") return no("closed", 409);
      throw error;
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("request file", error instanceof Error ? error.message : error);
    return no("unknown", 500);
  }
}
