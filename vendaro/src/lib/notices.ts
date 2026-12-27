import type messages from "../../messages/en.json";

/** What app.notification_view() in the database returns. */
export type Notice = {
  id: string; kind: Exclude<keyof (typeof messages)["notices"]["title"], never>; at: string; read: boolean; times: number; side: "buyer" | "supplier" | null;
  name: string | null; product: string | null; request: string | null; conversationId: string | null; supplierId: string | null; productId: string | null; requestId: string | null;
};
/** Where a notification leads. The same for the page and for every other channel. */
export function noticePath(n: Notice): string {
  if (n.conversationId) return `${n.side === "supplier" ? "/supplier" : ""}/messages/${n.conversationId}`;
  if (n.kind === "request_match") return `/supplier/requests/${n.requestId}`;
  if (n.kind === "saved_news") return `/suppliers/${n.supplierId}`;
  if (n.kind.startsWith("product_")) return `/supplier/products/${n.productId}`;
  if (n.kind.startsWith("plan_") || n.kind.startsWith("payment_")) return "/supplier/plan";
  return n.kind.startsWith("change_") ? "/supplier/verification" : "/supplier";
}
type Say = (key: string, values?: Record<string, string | number>) => string;
/** Title and one line more, in the language of t (the "notices" texts). Never the text of a message. */
export function noticeText(n: Notice, t: Say) {
  const about = n.request ?? n.product, values = { name: n.name ?? t("someone"), times: n.times, about: about ?? "" };
  const detail = n.kind === "message" || n.kind === "request_answer" ? (about ? t("about", { about }) : t("newMessages", { times: n.times })) : n.kind === "saved_news" ? (n.product ? t("newProduct", { product: n.product, more: n.times - 1 }) : "") : n.kind === "request_match" || n.kind.startsWith("product_") ? (about ?? "") : t(`detail.${n.kind}`);
  return { title: t(`title.${n.kind}`, values), detail };
}
