import { keepDraft } from "@/lib/drafts";
import { isId } from "@/lib/names";
import { withinLimit } from "@/lib/rate-limit";
import { messageMax } from "@/lib/validation";

/** Keeps a visitor's first message until they sign in. */
export async function POST(request: Request) {
  if (!["same-origin", null].includes(request.headers.get("sec-fetch-site"))) return Response.json({ error: "unknown" }, { status: 403 });
  const form = await request.formData().catch(() => null), body = String(form?.get("body") ?? "").trim(), supplier = form?.get("supplier"), product = form?.get("product");
  if (!isId(supplier) || !body) return Response.json({ error: "empty" }, { status: 400 });
  if (body.length > messageMax) return Response.json({ error: "tooLong" }, { status: 400 });
  try {
    if (!(await withinLimit("draft", supplier, 200, 20))) return Response.json({ error: "tooFast" }, { status: 429 });
    await keepDraft({ kind: "message", data: { supplier, product: isId(product) ? product : null, body } });
    return Response.json({ ok: true });
  } catch (error) {
    console.error("draft", error instanceof Error ? error.message : error);
    return Response.json({ error: "unknown" }, { status: 500 });
  }
}
