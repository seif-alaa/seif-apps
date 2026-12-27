import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";

export const pageSize = 25;
/** Page number from the address, and the rows to ask for. */
export function paging(value: string | string[] | undefined) {
  const page = Math.min(10_000, Math.max(1, Number.parseInt(String(value), 10) || 1));
  return { page, from: (page - 1) * pageSize, to: page * pageSize - 1 };
}
export function Pager({ path, query, page, total, size = pageSize }: { path: string; query?: Record<string, string>; page: number; total: number; size?: number }) {
  const t = useTranslations("common"), a = useTranslations("admin");
  const pages = Math.ceil(total / size);
  if (pages < 2) return null;
  const to = (n: number, text: string) => <Link className="btn btn--secondary btn--sm" href={{ pathname: path, query: { ...query, page: n } }}>{text}</Link>;
  return <nav className="row" aria-label={a("pageOf", { page, pages })}>{page > 1 && to(page - 1, t("previous"))}<span className="text-body-sm">{a("pageOf", { page, pages })}</span>{page < pages && to(page + 1, t("next"))}</nav>;
}
export function FilterLinks({ label, path, name, current, options }: { label: string; path: string; name: string; current: string; options: [value: string, text: string][] }) {
  return (
    <nav className="row" aria-label={label} style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>
      {options.map(([v, text]) => <Link key={v} className="chip" href={v ? { pathname: path, query: { [name]: v } } : path} aria-current={v === current ? "page" : undefined}>{text}</Link>)}
    </nav>
  );
}
export function Table({ label, head, children }: { label: string; head: string[]; children: ReactNode }) {
  return (
    <div className="panel table-scroll" tabIndex={0} role="region" aria-label={label}>
      <table className="table"><thead><tr>{head.map((h) => <th key={h} scope="col">{h}</th>)}</tr></thead><tbody>{children}</tbody></table>
    </div>
  );
}
