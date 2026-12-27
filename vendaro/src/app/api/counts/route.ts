import { getCounts } from "@/lib/conversations";
export const GET = async () => Response.json(await getCounts(), { headers: { "Cache-Control": "private, no-store" } });
