import { useTranslations } from "next-intl";
import { Tag } from "./ui";

type Row = { status: string; review: string; hidden_at: string | null };
export const productState = (p: Row) => (p.hidden_at ? "hidden" : p.status !== "draft" ? (p.status as "live" | "not_taking_orders") : p.review === "waiting" ? "waiting" : p.review === "refused" ? "refused" : "draft");
export function ProductState({ p }: { p: Row }) {
  const t = useTranslations("products"), s = productState(p);
  return <Tag kind={s === "live" ? "success" : s === "hidden" ? "error" : s === "refused" || s === "waiting" ? "warning" : undefined}>{t(s)}</Tag>;
}
