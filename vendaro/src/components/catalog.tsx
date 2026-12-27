import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import type { ProductCardData, SupplierCardData, SupplierPageData } from "@/lib/catalog";
import { priceText, rangeText } from "@/lib/format";
import { CheckIcon, ChevronIcon, ErrorIcon, FactoryIcon, PhotoIcon, ShieldIcon } from "./icons";
import { ReplyTime } from "./reply-time";
import { SaveButton } from "./save-button";
import { DateText, Empty, Tag } from "./ui";

/** type "product" or "photo" (a supplier's). Phones get the 480px copy. Empty alt: the text next to it says the same. */
export function Photo({ id, type, alt = "", sizes, wide, eager, link }: { id: string | null; type: "product" | "photo"; alt?: string; sizes: string; wide?: boolean; eager?: boolean; link?: boolean }) {
  const t = useTranslations("catalog"), className = wide ? "photo photo--wide" : "photo", url = `/api/files/${type}/${id}`;
  if (!id) return <span className={className}><span className="photo-empty"><PhotoIcon size="lg" /><span>{t("noPhoto")}</span></span></span>;
  // Not next/image: its shared cache would keep serving a photo after the supplier is hidden.
  // eslint-disable-next-line @next/next/no-img-element
  const image = <img src={`${url}?w=960`} srcSet={`${url}?w=480 480w, ${url}?w=960 960w, ${url} 2000w`} sizes={sizes} alt={alt} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : undefined} decoding="async" />;
  return link ? <a className={className} href={url} target="_blank" rel="noreferrer">{image}</a> : <span className={className}>{image}</span>;
}
/** The designed gallery. Photos it has no room for are in the grid below. */
export function Gallery({ ids, type, name }: { ids: string[]; type: "product" | "photo"; name: string }) {
  const t = useTranslations("catalog");
  if (!ids.length) return <Photo id={null} type={type} sizes="100vw" wide />;
  const photo = (id: string, i: number, wide = false) => <Photo key={id} id={id} type={type} alt={t("photoOf", { name, n: i + 1 })} sizes={i ? "(min-width: 1024px) 280px, 50vw" : "(min-width: 1024px) 560px, 100vw"} wide={wide} eager={!i} link />;
  const large = ids.length > 2;
  return (
    <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>
      {large ? <div className="gallery">{ids.slice(0, 3).map((id, i) => photo(id, i, i > 0))}</div> : photo(ids[0]!, 0)}
      {ids.length > 1 && <ul className="grid photos">{ids.map((id, i) => i > 0 && <li key={id} className={large && i < 3 ? "only-phone" : undefined}>{photo(id, i)}</li>)}</ul>}
    </div>
  );
}

const Num = ({ children }: { children: ReactNode }) => <span className="num" dir="ltr">{children}</span>;
type SpecData = Pick<ProductCardData, "moq" | "unit" | "unitOne" | "priceMin" | "priceMax" | "currency" | "leadMin" | "leadMax">;
type Delivery = { min: number | null; max: number | null; country: string | null };
/** Making the MOQ and bringing it to the buyer, added up. Nothing is shown unless the supplier gave both. */
function ExpectedDelivery({ p, delivery: d }: { p: SpecData; delivery: Delivery }) {
  const t = useTranslations("catalog");
  if (!p.leadMin || !d.min) return null;
  return (
    <div className="wide">
      <dt>{t.rich("expected", { moq: () => <Num>{p.moq.toLocaleString("en")}</Num>, unit: p.unit })}</dt>
      <dd className="text-price"><Days from={p.leadMin + d.min} to={(p.leadMax ?? p.leadMin) + (d.max ?? d.min)} /></dd>
      <dd className="text-caption is-muted">{t.rich(d.country ? "expectedPartsIn" : "expectedParts", { lead: () => <Num>{rangeText(p.leadMin!, p.leadMax)}</Num>, delivery: () => <Num>{rangeText(d.min!, d.max)}</Num>, country: d.country ?? "" })}</dd>
    </div>
  );
}
export function ProductSpecs({ p, reply, delivery }: { p: SpecData; reply?: number | null; delivery?: Delivery }) {
  const t = useTranslations("catalog");
  return (
    <dl className="specs">
      <div><dt>{t("moq")}</dt><dd className="text-moq"><Num>{p.moq.toLocaleString("en")}</Num> {p.unit}</dd></div>
      <div><dt>{t("price", { unit: p.unitOne })}</dt><dd className="text-price">{p.priceMin && p.currency ? <Num>{priceText(p.priceMin, p.priceMax, p.currency)}</Num> : <span className="text-label">{t("askSupplier")}</span>}</dd></div>
      {p.leadMin && <div><dt>{t("lead")}</dt><dd className="text-price"><Days from={p.leadMin} to={p.leadMax} /></dd></div>}
      {delivery && <ExpectedDelivery p={p} delivery={delivery} />}
      <Reply minutes={reply} />
    </dl>
  );
}
function Days({ from, to }: { from: number; to: number | null }) {
  return useTranslations("catalog").rich("days", { range: () => <Num>{rangeText(from, to)}</Num> });
}
/** Measured from real answers. No row until there are enough of them. */
function Reply({ minutes }: { minutes?: number | null }) {
  const t = useTranslations("catalog");
  return !!minutes && <div><dt>{t("replyTime")}</dt><dd className="text-price"><ReplyTime minutes={minutes} /></dd></div>;
}
export function SupplierSpecs({ s }: { s: SupplierCardData }) {
  const t = useTranslations("catalog");
  if (!s.moqMin && !s.leadMin && !s.replyMinutes) return null;
  return (
    <dl className="specs">
      {s.moqMin && <div><dt>{t("moqRange")}</dt><dd className="text-moq"><Num>{rangeText(s.moqMin, s.moqMax)}</Num> {s.unit}</dd></div>}
      {s.leadMin && <div><dt>{t("lead")}</dt><dd className="text-price"><Days from={s.leadMin} to={s.leadMax} /></dd></div>}
      <Reply minutes={s.replyMinutes} />
    </dl>
  );
}
/** On cards the whole card is one link, so the mark is not a button there. */
function VerifiedMark() {
  return <span className="verified"><ShieldIcon />{useTranslations("catalog")("verified")}</span>;
}
export function Made({ track }: { track: SupplierCardData["track"] }) {
  const t = useTranslations("track");
  return track && <span className="factory"><FactoryIcon size="sm" />{t(track)}</span>;
}
export function Place({ s }: { s: SupplierCardData }) {
  const t = useTranslations("catalog");
  return s.city && <span className="text-body-sm is-secondary">{s.country ? t("location", { city: s.city, country: s.country }) : s.city}</span>;
}

export function ProductCard({ p, saved, supplier = true }: { p: ProductCardData; saved: boolean; supplier?: boolean }) {
  const t = useTranslations("catalog"), c = useTranslations("common");
  return (
    <article className={`card product-card${p.takingOrders ? "" : " is-disabled"}`}>
      <Photo id={p.photo} type="product" sizes="(min-width: 1024px) 300px, (min-width: 768px) 50vw, 100vw" />
      <SaveButton kind="product" id={p.id} saved={saved} name={p.name} />
      <div className="card-body">
        {(!p.takingOrders || p.demo) && <div className="row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>{!p.takingOrders && <Tag>{t("notTaking")}</Tag>}{p.demo && <Tag>{c("demo")}</Tag>}</div>}
        <h3 className="card-title"><Link href={`/products/${p.id}`} prefetch={false}><bdi lang={p.nameLocale}>{p.name}</bdi></Link></h3>
        {supplier && <div className="supplier-line"><span><bdi lang={p.supplierLocale ?? undefined}>{p.supplier}</bdi></span><VerifiedMark /></div>}
        <ProductSpecs p={p} />
      </div>
    </article>
  );
}
export function SupplierCard({ s, saved }: { s: SupplierCardData; saved: boolean }) {
  const c = useTranslations("common");
  return (
    <article className="card supplier-card">
      <Photo id={s.photo} type="photo" wide sizes="(min-width: 1024px) 300px, (min-width: 768px) 50vw, 100vw" />
      <SaveButton kind="supplier" id={s.id} saved={saved} name={s.name ?? ""} />
      <div className="card-body">
        <div className="supplier-line"><h3 className="card-title"><Link href={`/suppliers/${s.id}`} prefetch={false}><bdi lang={s.nameLocale ?? undefined}>{s.name}</bdi></Link></h3><VerifiedMark /></div>
        <div className="row" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}><Made track={s.track} /><Place s={s} />{s.demo && <Tag>{c("demo")}</Tag>}</div>
        {s.categories.length > 0 && <Categories names={s.categories} />}
        <SupplierSpecs s={s} />
      </div>
    </article>
  );
}
export function Categories({ names }: { names: string[] }) {
  const comma = useTranslations("catalog")("comma");
  return <p className="text-body-sm is-secondary">{names.join(comma)}</p>;
}

/** The real dates of both checks. Every public supplier has passed them. */
export function ChecksList({ s }: { s: Pick<SupplierPageData, "interviewOn" | "qualityOn"> }) {
  const t = useTranslations("badge");
  return (
    <>
      <ul>
        {([["interview", s.interviewOn], ["quality", s.qualityOn]] as const).map(([key, date]) => (
          <li key={key}><CheckIcon /><b className="text-label">{t(key)}</b><span className="text-caption is-muted"><DateText value={date} /></span><p className="text-body-sm is-secondary">{t(`${key}Body`)}</p></li>
        ))}
      </ul>
      <footer className="text-body-sm is-secondary">{t("footer")}</footer>
    </>
  );
}

export function CardGrid({ cols = 3, children }: { cols?: number; children: ReactNode }) {
  return <div className="grid" style={{ "--cols": cols } as React.CSSProperties}>{children}</div>;
}
export function CardsLoading({ count = 6, cols = 3 }: { count?: number; cols?: number }) {
  const t = useTranslations("common");
  return (
    <div aria-busy="true">
      <span className="sr-only" role="status">{t("loading")}</span>
      <CardGrid cols={cols}>
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="card" aria-hidden="true"><span className="skeleton" style={{ aspectRatio: "4 / 3" }} /><div className="card-body">
            <span className="skeleton" style={{ height: 20, width: "70%" }} /><span className="skeleton" style={{ height: 16, width: "50%" }} /><span className="skeleton" style={{ height: 32 }} /><span className="skeleton" style={{ height: 32 }} />
          </div></div>
        ))}
      </CardGrid>
    </div>
  );
}
export function LoadFailed({ href }: { href: string }) {
  const c = useTranslations("common");
  return <Empty icon={<ErrorIcon size="lg" />} title={c("loadFailed")} body={c("loadFailedBody")}><a className="btn btn--secondary" href={href}>{c("tryAgain")}</a></Empty>;
}
export function CategoryTiles({ items }: { items: { slug: string; name: string }[] }) {
  return (
    <div className="grid" style={{ "--cols": 4 } as React.CSSProperties}>
      {items.map((c) => <Link key={c.slug} className="category" href={{ pathname: "/search", query: { category: c.slug } }}>{c.name}<ChevronIcon /></Link>)}
    </div>
  );
}
