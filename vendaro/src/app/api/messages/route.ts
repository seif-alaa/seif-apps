import type messages from "../../../../messages/en.json";
import { getConversation, getMessages } from "@/lib/conversations";
import { maxBytes, prepare, shownName } from "@/lib/files";
import { isId } from "@/lib/names";
import { withinLimit } from "@/lib/rate-limit";
import { db, serviceDb } from "@/lib/supabase";
import { messageMax } from "@/lib/validation";

export type SendError = keyof (typeof messages)["sendErrors"];
const no = (error: SendError, status = 400) => Response.json({ error }, { status });
const sameSite = (request: Request) => ["same-origin", null].includes(request.headers.get("sec-fetch-site"));
const known: Record<string, SendError> = {
  conversation_read_only: "readOnly", supplier_unavailable: "supplierGone", too_fast: "tooFast", too_many_conversations: "tooManyConversations", empty_message: "empty", too_many_files: "tooManyFiles",
  not_allowed: "notAllowed", request_closed: "requestClosed", not_signed_in: "session",
};
const mostFiles = 5;

/** The newest messages, or the ones before a time, with the state of the conversation. */
export async function GET(request: Request) {
  const query = new URL(request.url).searchParams, id = query.get("conversation"), locale = query.get("locale") === "ar" ? "ar" : "en", before = query.get("before") ?? undefined;
  if (!isId(id) || (before && Number.isNaN(Date.parse(before)))) return new Response(null, { status: 404 });
  try {
    const [view, list] = await Promise.all([getConversation(id, locale), getMessages(id, locale, before)]);
    return view && list ? Response.json({ view, messages: list }, { headers: { "Cache-Control": "private, no-store" } }) : new Response(null, { status: 404 });
  } catch (error) {
    console.error("messages", error);
    return new Response(null, { status: 500 });
  }
}

/** Sends one message. The key makes a second try harmless: the database keeps the first one. */
export async function POST(request: Request) {
  if (!sameSite(request)) return no("unknown", 403);
  if (Number(request.headers.get("content-length") ?? 0) > mostFiles * maxBytes + 200_000) return no("fileSize", 413);
  const stored: string[] = [], bucket = serviceDb().storage.from("message-files");
  const undo = async () => { if (stored.length) await bucket.remove(stored); };
  try {
    const supabase = await db();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return no("session", 401);
    const form = await request.formData().catch(() => null);
    if (!form) return no("unknown");
    const id = (name: string) => { const v = form.get(name); return isId(v) ? v : undefined; };
    const body = String(form.get("body") ?? ""), key = id("key"), files = form.getAll("files").filter((f): f is File => f instanceof File && f.size > 0);
    if (!key) return no("unknown");
    if (body.trim().length > messageMax) return no("tooLong");
    if (files.length > mostFiles) return no("tooManyFiles");
    if (files.some((f) => f.size > maxBytes)) return no("fileSize", 413);
    if (files.length && !(await withinLimit("message-file", user.id, 80, 200))) return no("tooFast", 429);

    const list = [];
    for (const file of files) { // one after the other: each may be a large photo
      const ready = await prepare(Buffer.from(await file.arrayBuffer()), true);
      if ("error" in ready) return await undo(), no(ready.error === "size" ? "fileSize" : ready.error === "broken" ? "fileBroken" : "fileType");
      const { name, body: content } = ready.files[0]!, path = `${user.id}/${name}`;
      const { error } = await bucket.upload(path, content, { contentType: ready.type });
      if (error) throw error;
      stored.push(path);
      list.push({ path, name: shownName(file.name, ready.type), type: ready.type, bytes: content.length });
    }
    const { data, error } = await supabase.rpc("send_message", { p_body: body, p_key: key, p_conversation: id("conversation"), p_supplier: id("supplier"), p_product: id("product"), p_request: id("request"), p_files: list });
    if (error) {
      await undo();
      if (known[error.message]) return no(known[error.message]!, 409);
      throw error;
    }
    const sent = data as { id: string; conversation: string; created: boolean };
    if (!sent.created) await undo(); // an earlier try had arrived
    return Response.json(sent);
  } catch (error) {
    console.error("send", error instanceof Error ? error.message : error);
    await undo().catch(() => {});
    return no("unknown", 500);
  }
}

/** Read up to this message. */
export async function PUT(request: Request) {
  if (!sameSite(request)) return new Response(null, { status: 403 });
  const { conversation, until } = (await request.json().catch(() => ({}))) as { conversation?: string; until?: string };
  if (!isId(conversation) || !until || Number.isNaN(Date.parse(until))) return new Response(null, { status: 400 });
  const { error } = await (await db()).rpc("mark_conversation_read", { p_conversation: conversation, p_until: until });
  if (error) console.error("read", error.message);
  return new Response(null, { status: error ? 500 : 204 });
}
