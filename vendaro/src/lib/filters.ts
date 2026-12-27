import { westernDigits } from "./validation";

type Params = Record<string, string | string[] | undefined>;
export const leadChoices = [7, 14, 30, 60] as const;
export const sorts = ["best", "moq", "reply", "lead"] as const;
export const catalogPageSize = 24;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() ?? "";
/** "a,b" from our links, or the same name twice from a plain form. */
const many = (v: string | string[] | undefined) => [...new Set([v ?? []].flat().flatMap((x) => x.split(",")).filter((x) => /^[a-z0-9_-]{1,60}$/.test(x)))].slice(0, 40);
const amount = (v: string | string[] | undefined, whole: boolean) => {
  const n = Number(westernDigits(one(v)).replace(/[\s,٬]/g, "").replace("٫", ".") || "x");
  return Number.isFinite(n) && n > 0 && n < 1e9 ? (whole ? Math.floor(n) || undefined : n) : undefined;
};

/** Reads the address. Anything we do not understand is left out, never an error. */
export function readFilters(p: Params) {
  const lead = Number(one(p.lead)), sort = one(p.sort), category = one(p.category), currency = one(p.currency);
  return {
    q: one(p.q).slice(0, 100), category: /^[a-z0-9-]{1,80}$/.test(category) ? category : "",
    moqFrom: amount(p.moqFrom, true), moqTo: amount(p.moqTo, true), priceFrom: amount(p.priceFrom, false), priceTo: amount(p.priceTo, false),
    currency: /^[A-Z]{3}$/.test(currency) ? currency : "EGP",
    made: many(p.made).filter((x) => x === "own_factory" || x === "without_factory"), city: many(p.city),
    lead: leadChoices.find((x) => x === lead), sort: sorts.find((x) => x === sort) ?? "best",
    page: Math.min(1000, Math.max(1, Number.parseInt(one(p.page), 10) || 1)),
  };
}
export type Filters = ReturnType<typeof readFilters>;
export type FilterGroup = "category" | "moq" | "made" | "lead" | "price" | "city";

/** Which filters are on. */
export function activeGroups(f: Filters): FilterGroup[] {
  const on: Record<FilterGroup, boolean> = { category: !!f.category, moq: !!(f.moqFrom || f.moqTo), made: !!f.made.length, lead: !!f.lead, price: !!(f.priceFrom || f.priceTo), city: !!f.city.length };
  return (Object.keys(on) as FilterGroup[]).filter((k) => on[k]);
}
/** The address again, tidy, with only what is set. */
export function toQuery(f: Filters, without?: FilterGroup | "all"): Record<string, string> {
  const keep = (g: FilterGroup) => without !== "all" && without !== g;
  const out: Record<string, string | number | undefined> = {
    q: f.q, category: keep("category") ? f.category : "", moqFrom: keep("moq") ? f.moqFrom : "", moqTo: keep("moq") ? f.moqTo : "", made: keep("made") ? f.made.join(",") : "", lead: keep("lead") ? f.lead : "",
    ...(keep("price") && (f.priceFrom || f.priceTo) ? { currency: f.currency, priceFrom: f.priceFrom, priceTo: f.priceTo } : {}), city: keep("city") ? f.city.join(",") : "", sort: f.sort === "best" ? "" : f.sort,
  };
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v).map(([k, v]) => [k, String(v)]));
}
