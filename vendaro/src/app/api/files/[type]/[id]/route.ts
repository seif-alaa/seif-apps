import { photoWidths, smallCopy } from "@/lib/files";
import { isId } from "@/lib/names";
import { db, serviceDb } from "@/lib/supabase";

const nothing = () => new Response(null, { status: 404 });

/** The row is read as the visitor or signed-in person, so the database decides who may see the file. */
export async function GET(request: Request, { params }: RouteContext<"/api/files/[type]/[id]">) {
  const { type, id } = await params;
  if (!isId(id)) return nothing();
  const supabase = await db();
  if (type === "document") {
    const { data } = await supabase.from("supplier_documents").select("storage_path").eq("id", id).maybeSingle();
    const file = data && await supabase.storage.from("supplier-documents").download(data.storage_path); // storage checks the person again
    if (!file || file.error) return nothing();
    const pdf = data.storage_path.endsWith(".pdf");
    return new Response(file.data, { headers: { "Content-Type": pdf ? "application/pdf" : "image/webp", "Content-Disposition": `inline; filename="file.${pdf ? "pdf" : "webp"}"`, "Cache-Control": "private, no-store" } });
  }
  if (type === "message" || type === "request") {
    const { data } = await supabase.from(type === "message" ? "message_attachments" : "request_files").select("storage_path, name, content_type").eq("id", id).maybeSingle();
    const file = data && await serviceDb().storage.from(type === "message" ? "message-files" : "request-files").download(data.storage_path);
    if (!file || file.error) return nothing();
    const pdf = data.content_type === "application/pdf";
    // A PDF from a stranger is saved, not opened inside our own address.
    return new Response(file.data, { headers: { "Content-Type": data.content_type, "Content-Disposition": `${pdf ? "attachment" : "inline"}; filename="file.${pdf ? "pdf" : "webp"}"; filename*=UTF-8''${encodeURIComponent(data.name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16)}`)}`, "Cache-Control": "private, no-store" } });
  }
  if (type !== "photo" && type !== "product") return nothing();
  const { data } = await supabase.from(type === "photo" ? "supplier_photos" : "product_photos").select("storage_path").eq("id", id).maybeSingle();
  if (!data) return nothing();
  const bucket = serviceDb().storage.from(type === "photo" ? "supplier-photos" : "product-photos");
  const width = photoWidths.find((w) => String(w) === new URL(request.url).searchParams.get("w"));
  let file = width ? await bucket.download(smallCopy(data.storage_path, width)) : null;
  if (!file || file.error) file = await bucket.download(data.storage_path); // photos from before the small copies
  if (file.error) return nothing();
  // Private: only this browser keeps it, so a suspended supplier's photos are not left in a shared cache.
  return new Response(file.data, { headers: { "Content-Type": "image/webp", "Content-Disposition": 'inline; filename="photo.webp"', "Cache-Control": "private, max-age=3600" } });
}
