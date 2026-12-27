import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { Form, Submit } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { requestColumns, RequestDetails, RequestFiles, RequestState } from "@/components/requests";
import { SearchForm } from "@/components/search-form";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { searchSuppliers } from "@/lib/catalog";
import { readFilters } from "@/lib/filters";
import { closeRequest, matchRequest } from "@/lib/message-actions";
import { isId, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/requests/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/requests", t("requests"), false);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/admin/requests/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/requests/${id}`);
  if (!isId(id)) notFound();
  const supabase = await db(), locale = await getLocale();
  const [t, a, c, x, found, matches] = await Promise.all([getTranslations("requests"), getTranslations("admin"), getTranslations("common"), getTranslations("catalog"), supabase.from("sourcing_requests").select(`${requestColumns}, buyer_id`).eq("id", id).maybeSingle(),
    supabase.from("sourcing_request_matches").select("supplier_id, suppliers(supplier_texts(locale, display_name))").eq("request_id", id).order("matched_at")]);
  if (found.error ?? matches.error) throw found.error ?? matches.error;
  const r = found.data;
  if (!r) notFound();
  const buyer = await supabase.from("profiles").select("display_name, company_name").eq("id", r.buyer_id).maybeSingle();
  const query = await searchParams, q = typeof query.q === "string" ? query.q.slice(0, 100) : "", open = r.status !== "closed";
  // Without a search: suppliers in the same category.
  const suggested = open ? await searchSuppliers(locale, readFilters(q ? { q } : { category: r.categories?.slug })) : null, taken = new Set(matches.data!.map((m) => m.supplier_id));
  const list = (suggested?.items ?? []).filter((s) => !taken.has(s.id));
  return (
    <Dashboard area="admin" current="/admin/requests">
      <div className="row"><h1 className="text-h1"><bdi>{r.product}</bdi></h1><RequestState status={r.status} /></div>
      <p>{t("from")} <bdi>{[buyer.data?.display_name, buyer.data?.company_name].filter(Boolean).join(" / ") || a("noName")}</bdi></p>
      <RequestDetails r={r} locale={locale} />
      <section className="stack"><h2 className="text-h3">{t("files")}</h2>{r.request_files.length ? <RequestFiles files={r.request_files} /> : <p className="is-muted">{t("noFiles")}</p>}</section>
      <section className="stack limit"><h2 className="text-h3">{t("matchedSuppliers")}</h2>
        {!taken.size ? <p className="is-muted">{t("noMatches")}</p> : (
          <ul className="lines panel">{matches.data!.map((m) => {
            const name = pickName(m.suppliers.supplier_texts, locale);
            return <li key={m.supplier_id}><Link className="link" href={`/admin/suppliers/${m.supplier_id}`}><bdi lang={name?.lang}>{name?.text ?? a("noName")}</bdi></Link>
              {open && <Form action={matchRequest} hidden={{ id, supplier: m.supplier_id, remove: "yes" }}><Submit kind="secondary">{t("unmatch")}</Submit></Form>}</li>;
          })}</ul>
        )}
      </section>
      {open && (
        <section className="stack limit"><h2 className="text-h3">{t("findSupplier")}</h2><p className="is-secondary">{q ? t("found", { q }) : r.categories ? t("sameCategory") : t("allSuppliers")}</p>
          <SearchForm key={q} label={t("findSupplier")} initial={q} path={`/admin/requests/${id}`} />
          {!list.length ? <p className="is-muted">{t("nobodyFound")}</p> : (
            <ul className="lines panel">{list.map((s) => <li key={s.id}><span className="cut"><Link className="link" href={`/suppliers/${s.id}`} target="_blank"><bdi lang={s.nameLocale ?? undefined}>{s.name}</bdi></Link><br /><span className="text-caption is-muted">{s.categories.join(x("comma"))}</span></span>
              <Form action={matchRequest} hidden={{ id, supplier: s.id }}><Submit kind="secondary">{t("match")}</Submit></Form></li>)}</ul>
          )}
        </section>
      )}
      {open && <FormDialog action={closeRequest} hidden={{ id }} open={t("close")} title={t("closeTitle")} body={t("closeBody")} keep={c("cancel")} confirm={t("close")} />}
    </Dashboard>
  );
}
