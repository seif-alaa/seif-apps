import { useTranslations } from "next-intl";
import { removeRequestFile } from "@/lib/message-actions";
import { priceText } from "@/lib/format";
import { label } from "@/lib/names";
import type { Json } from "@/lib/database.types";
import { FileIcon, RemoveIcon } from "./icons";
import { DateText, Details, Tag } from "./ui";

export const requestColumns = "id, product, details, quantity, budget, currency_code, needed_by, status, created_at, units(names), categories(names, slug), request_files(id, name, content_type)" as const;
export type RequestData = {
  id: string; product: string; details: string | null; quantity: number | null; budget: number | null; currency_code: string | null; needed_by: string | null; status: string; created_at: string;
  units: { names: Json } | null; categories: { names: Json; slug: string } | null; request_files: { id: string; name: string; content_type: string }[];
};
export function RequestState({ status, answers = 0 }: { status: string; answers?: number }) {
  const t = useTranslations("requests");
  return status === "closed" ? <Tag>{t("closed")}</Tag> : answers ? <Tag kind="success">{t("answered", { n: answers })}</Tag> : status === "matched" ? <Tag kind="success">{t("matched")}</Tag> : <Tag kind="warning">{t("open")}</Tag>;
}
export function RequestDetails({ r, locale }: { r: RequestData; locale: string }) {
  const t = useTranslations("requests"), num = (v: string) => <span className="num" dir="ltr">{v}</span>;
  return <Details rows={[
    [t("category"), label(r.categories?.names, locale)], [t("quantity"), r.quantity && <>{num(r.quantity.toLocaleString("en"))} {label(r.units?.names, locale)}</>],
    [t("budget"), r.budget && r.currency_code ? num(priceText(r.budget, null, r.currency_code)) : null], [t("neededBy"), r.needed_by && <DateText value={r.needed_by} />],
    [t("details"), r.details && <bdi key="d">{r.details}</bdi>], [t("sentOn"), <DateText key="s" value={r.created_at} />],
  ]} />;
}
/** Files of a request. The buyer can take one away while it is open. */
export function RequestFiles({ files, own = false }: { files: RequestData["request_files"]; own?: boolean }) {
  const f = useTranslations("files");
  return files.length > 0 && (
    <ul className="lines panel">
      {files.map((x) => (
        <li key={x.id}><a className="link row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties} href={`/api/files/request/${x.id}`} {...(x.content_type === "application/pdf" ? { download: true } : { target: "_blank", rel: "noreferrer" })}><FileIcon /><bdi>{x.name}</bdi></a>
          {own && <form action={removeRequestFile}><input type="hidden" name="id" value={x.id} /><button className="icon-btn" aria-label={f("remove", { name: x.name })}><RemoveIcon /></button></form>}</li>
      ))}
    </ul>
  );
}
