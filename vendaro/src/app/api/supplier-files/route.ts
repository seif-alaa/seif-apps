import { type FileError, maxBytes, prepare } from "@/lib/files";
import { withinLimit } from "@/lib/rate-limit";
import { db, serviceDb } from "@/lib/supabase";

const kinds = ["commercial_register", "tax_card", "factory_licence", "other"];
const no = (error: FileError, status = 400) => Response.json({ error }, { status });
const dbErrors: Record<string, FileError> = { too_many_files: "limit", not_editable: "locked", not_allowed: "locked" };

/** One file at a time, for the supplier the signed-in person owns. */
export async function POST(request: Request) {
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return no("unknown", 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes + 100_000) return no("size", 413);
  try {
    const supabase = await db();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return no("locked", 401);
    const owner = await supabase.from("supplier_members").select("supplier_id").eq("user_id", user.id).eq("role", "owner").limit(1).maybeSingle();
    if (owner.error) throw owner.error;
    if (!owner.data) return no("locked", 403);
    if (!(await withinLimit("upload", user.id, 80, 200))) return no("tooMany", 429);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file"), target = String(form?.get("target")), kind = String(form?.get("kind"));
    if (!(file instanceof File) || !["sample", "factory", "document"].includes(target) || (target === "document" && !kinds.includes(kind))) return no("broken");
    const isDocument = target === "document";
    const ready = await prepare(Buffer.from(await file.arrayBuffer()), isDocument);
    if ("error" in ready) return no(ready.error);

    const supplier = owner.data.supplier_id, path = `${supplier}/${ready.name}`;
    // People cannot write to storage themselves, so every stored file has passed the checks above.
    const bucket = serviceDb().storage.from(isDocument ? "supplier-documents" : "supplier-photos");
    const stored = await bucket.upload(path, ready.body, { contentType: ready.type });
    if (stored.error) throw stored.error;
    const { error } = isDocument
      ? await supabase.rpc("add_supplier_document", { p_supplier: supplier, p_kind: kind, p_path: path })
      : await supabase.rpc("add_supplier_photo", { p_supplier: supplier, p_kind: target, p_path: path });
    if (error) {
      await bucket.remove([path]);
      if (dbErrors[error.message]) return no(dbErrors[error.message]!, 409);
      throw error;
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("upload", error instanceof Error ? error.message : error);
    return no("unknown", 500);
  }
}
