import { isId } from "@/lib/names";
import { db } from "@/lib/supabase";

/** Private files. Both the lookup and the download run as the signed-in person, so the database decides who may read. */
export async function GET(_: Request, { params }: RouteContext<"/api/files/[type]/[id]">) {
  const { type, id } = await params;
  if (!isId(id) || !["photo", "document"].includes(type)) return new Response(null, { status: 404 });
  const supabase = await db();
  const { data } = await supabase.from(type === "photo" ? "supplier_photos" : "supplier_documents").select("storage_path").eq("id", id).maybeSingle();
  if (!data) return new Response(null, { status: 404 });
  const file = await supabase.storage.from(type === "photo" ? "supplier-photos" : "supplier-documents").download(data.storage_path);
  if (file.error) return new Response(null, { status: 404 });
  const pdf = data.storage_path.endsWith(".pdf");
  return new Response(file.data, { headers: {
    "Content-Type": pdf ? "application/pdf" : "image/webp", "Content-Disposition": `inline; filename="file.${pdf ? "pdf" : "webp"}"`,
    "Cache-Control": type === "photo" ? "private, max-age=300" : "private, no-store",
  } });
}
