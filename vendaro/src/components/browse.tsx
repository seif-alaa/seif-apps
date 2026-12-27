import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { getCategories, getCities, savedIds, searchProducts, searchSuppliers } from "@/lib/catalog";
import { activeGroups, catalogPageSize, type FilterGroup, type Filters as FilterValues, leadChoices, sorts, toQuery } from "@/lib/filters";
import { countSearch } from "@/lib/stats";
import { CardGrid, LoadFailed, ProductCard, SupplierCard } from "./catalog";
import { Filters, type Group, SortSelect } from "./filters";
import { SearchIcon } from "./icons";
import { Pager } from "./list";
import { Banner, Empty } from "./ui";

/** Products or suppliers, with their filters. The product page has all six filters, suppliers three. */
export async function Results({ kind, f }: { kind: "products" | "suppliers"; f: FilterValues }) {
  const locale = await getLocale(), products = kind === "products", path = products ? "/search" : "/suppliers";
  const [t, x, track, categories, cities, found] = await Promise.all([
    getTranslations("catalog"), getTranslations("filters"), getTranslations("track"), getCategories(locale), getCities(locale),
    (products ? searchProducts(locale, f) : searchSuppliers(locale, f)).catch((error: unknown) => { console.error("search", error); return null; }),
  ]);
  if (!found) return <LoadFailed href={`/${locale}${path}?${new URLSearchParams(toQuery(f))}`} />;
  const on = activeGroups(f).filter((g) => products || g === "category" || g === "made" || g === "city");
  if (f.q && f.page === 1 && !on.length && products) await countSearch(f.q, locale, found.total);

  const under = (id: string): string[] => [id, ...categories.filter((c) => c.parentId === id).flatMap((c) => under(c.id))];
  const counted = categories.map((c) => ({ ...c, n: found.category[c.slug] ?? 0 }));
  const top = counted.filter((c) => !c.parentId || !categories.some((p) => p.id === c.parentId));
  const option = (c: (typeof counted)[number]) => ({ value: c.slug, label: c.name, n: c.n });
  const only = (...list: Group[]) => (products ? list : []);
  const groups: Group[] = [
    { type: "one", name: "category", legend: x("category"), options: [{ value: "", label: x("any") }, ...top.flatMap((c) => [option(c), ...counted.filter((k) => k.id !== c.id && under(c.id).includes(k.id)).map(option)])] },
    ...only({ type: "range", from: "moqFrom", to: "moqTo", legend: x("moq") }),
    { type: "many", name: "made", legend: x("made"), options: (["own_factory", "without_factory"] as const).map((v) => ({ value: v, label: track(v), n: found.made[v] ?? 0 })) },
    ...only(
      { type: "one", name: "lead", legend: x("lead"), options: [{ value: "", label: x("any") }, ...leadChoices.map((d) => ({ value: String(d), label: x("upTo", { n: d }), n: found.lead?.[d] ?? 0 }))] },
      { type: "range", from: "priceFrom", to: "priceTo", decimal: true, legend: x("price"), choose: { name: "currency", label: x("currency"), initial: f.currency, options: ["EGP", "USD"].map((v) => ({ value: v, label: v })) } },
    ),
    { type: "many", name: "city", legend: x("city"), options: cities.map((c) => ({ ...c, n: found.city[c.value] ?? 0 })).sort((a, b) => b.n - a.n) },
  ];
  const all = toQuery(f), { q, sort, ...values } = all, keep = { ...(q ? { q } : {}), ...(sort ? { sort } : {}) };
  const count = products ? t("countProducts", { n: found.total }) : t("countSuppliers", { n: found.total });
  const items = found.items, saved = await savedIds(products ? "product" : "supplier", items.map((i) => i.id));
  // Taking one filter away helps only when it brings something back.
  const askTo = { pathname: "/requests/new", query: { ...(f.q ? { q: f.q } : {}), ...(f.category ? { category: f.category } : {}) } }, ask = <Link className="btn btn--primary" href={askTo}>{t("tellUs")}</Link>;
  const helpful = on.filter((g) => (found.without[g] ?? 0) > 0);
  return (
    <div className="results">
      <Filters groups={groups} values={values} keep={keep} on={on.length} show={x("show", { count })} />
      <section className="stack" aria-label={t("results")} style={{ "--gap": "var(--space-5)" } as React.CSSProperties}>
        <div className="results-head">
          <p className="is-secondary" role="status">{count}</p>
          {products && found.total > 1 && <SortSelect value={f.sort} keep={{ ...(q ? { q } : {}), ...values }} options={sorts.map((v) => ({ value: v, label: x(({ best: "best", moq: "sortMoq", reply: "sortReply", lead: "sortLead" } as const)[v]) }))} />}
        </div>
        {found.similar && items.length > 0 && <Banner kind="info" action={<Link className="link" href={askTo}>{t("tellUs")}</Link>}>{t("similar")}</Banner>}
        {items.length ? (
          <CardGrid>{products ? (items as Parameters<typeof ProductCard>[0]["p"][]).map((p) => <ProductCard key={p.id} p={p} saved={saved.has(p.id)} />) : (items as Parameters<typeof SupplierCard>[0]["s"][]).map((s) => <SupplierCard key={s.id} s={s} saved={saved.has(s.id)} />)}</CardGrid>
        ) : on.length ? (
          <Empty icon={<SearchIcon size="lg" />} title={t("noMatch")} body={t("noMatchBody")}>
            <div className="row" style={{ justifyContent: "center" }}>
              {ask}
              {helpful.map((g: FilterGroup) => <Link key={g} className="btn btn--secondary" href={{ pathname: path, query: toQuery(f, g) }}>{t(`remove_${g}`)}</Link>)}
              {(!helpful.length || on.length > 1) && <Link className="btn btn--quiet" href={{ pathname: path, query: toQuery(f, "all") }}>{x("clearAll")}</Link>}
            </div>
          </Empty>
        ) : f.q ? (
          <Empty icon={<SearchIcon size="lg" />} title={t("noResults", { q: f.q })} body={t("noResultsBody")}><div className="row" style={{ justifyContent: "center" }}>{ask}<Link className="btn btn--secondary" href="/categories">{t("browseCategories")}</Link></div></Empty>
        ) : found.total ? <Link className="btn btn--secondary" href={{ pathname: path, query: all }}>{t("firstPage")}</Link>
          : <Empty icon={<SearchIcon size="lg" />} title={products ? t("emptyProducts") : t("emptySuppliers")} body={t("emptyBody")} />}
        <Pager path={path} query={all} page={f.page} total={found.total} size={catalogPageSize} />
      </section>
    </div>
  );
}

/** The same words, looked up as products or as suppliers. */
export async function KindTabs({ current, q }: { current: "products" | "suppliers"; q: string }) {
  const t = await getTranslations("catalog");
  return (
    <nav className="tabs" aria-label={t("results")}>
      {([["products", "/search"], ["suppliers", "/suppliers"]] as const).map(([k, path]) => (
        <Link key={k} className="tab" href={q ? { pathname: path, query: { q } } : path} aria-current={k === current ? "page" : undefined}>{t(k)}</Link>
      ))}
    </nav>
  );
}
