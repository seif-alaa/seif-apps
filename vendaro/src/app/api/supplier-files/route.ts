import { type FileError, maxBytes, prepare } from "@/lib/files";
import { isId } from "@/lib/names";
import { withinLimit } from "@/lib/rate-limit";
import { db, serviceDb } from "@/lib/supabase";

const kinds = ["commercial_register", "tax_card", "factory_licence", "other"];
const buckets = { sample: "supplier-photos", factory: "supplier-photos", profile: "supplier-photos", product: "product-photos", document: "supplier-documents" } as const;
const no = (error: FileError, status = 400) => Response.json({ error }, { status });
const dbErrors: Record<string, FileError> = { too_many_files: "limit", not_editable: "locked", not_allowed: "locked", not_approved: "locked" };

/** One file at a time, for the company of the signed-in person. The database decides whether they may add it. */
export async function POST(request: Request) {
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return no("unknown", 403);
  if (Number(request.headers.get("content-length") ?? 0) > maxBytes + 100_000) return no("size", 413);
  try {
    const supabase = await db();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return no("locked", 401);
    const member = await supabase.from("supplier_members").select("supplier_id, role").eq("user_id", user.id).order("created_at").limit(1).maybeSingle();
    if (member.error) throw member.error;
    if (!member.data) return no("locked", 403);
    if (!(await withinLimit("upload", user.id, 80, 200))) return no("tooMany", 429);

    const form = await request.formData().catch(() => null);
    const file = form?.get("file"), target = String(form?.get("target")) as keyof typeof buckets, kind = String(form?.get("kind")), product = form?.get("product");
    if (!(file instanceof File) || !Object.hasOwn(buckets, target) || (target === "document" && !kinds.includes(kind)) || (target === "product" && !isId(product))) return no("broken");
    if (member.data.role !== "owner" && target !== "product") return no("locked", 403); // staff manage products only
    const ready = await prepare(Buffer.from(await file.arrayBuffer()), target === "document");
    if ("error" in ready) return no(ready.error);

    const supplier = member.data.supplier_id, paths = ready.files.map((f) => `${supplier}/${f.name}`), path = paths[0]!;
    // People cannot write to storage themselves, so every stored file has passed the checks above.
    const bucket = serviceDb().storage.from(buckets[target]);
    const stored = await Promise.all(ready.files.map((f, i) => bucket.upload(paths[i]!, f.body, { contentType: ready.type })));
    const failed = stored.find((r) => r.error);
    if (failed) { await bucket.remove(paths); throw failed.error; }
    const { error } = target === "document" ? await supabase.rpc("add_supplier_document", { p_supplier: supplier, p_kind: kind, p_path: path })
      : target === "product" ? await supabase.rpc("add_product_photo", { p_product: String(product), p_path: path })
      : target === "profile" ? await supabase.rpc("add_profile_photo", { p_supplier: supplier, p_path: path })
      : await supabase.rpc("add_supplier_photo", { p_supplier: supplier, p_kind: target, p_path: path });
    if (error) {
      await bucket.remove(paths);
      if (dbErrors[error.message]) return no(dbErrors[error.message]!, 409);
      throw error;
    }
    return Response.json({ ok: true });
  } catch (error) {
    console.error("upload", error instanceof Error ? error.message : error);
    return no("unknown", 500);
  }
}
