import { receive } from "@/lib/payments";

/** Messages from the payment provider. No session: the signature is the proof. */
export async function POST(request: Request, { params }: RouteContext<"/api/payments/[provider]">) {
  if (Number(request.headers.get("content-length") ?? 0) > 100_000) return new Response(null, { status: 413 });
  const body = await request.text();
  if (body.length > 100_000) return new Response(null, { status: 413 });
  const { status, result } = await receive((await params).provider, request.headers, body);
  return Response.json({ result }, { status });
}
