import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { MessageForm } from "@/components/message-form";
import { requestColumns, RequestDetails, RequestFiles } from "@/components/requests";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSupplier } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/requests/[id]">): Promise<Metadata> {
  const t = await getTranslations("requests");
  return pageMeta((await params).locale as Locale, "/supplier/requests", t("supplierTitle"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/supplier/requests/[id]">) {
  const { id } = await params, { membership } = await requireSupplier(`/supplier/requests/${id}`), locale = await getLocale();
  if (!isId(id)) notFound();
  const supabase = await db(), supplier = membership.supplier_id;
  const [t, p, found, sent, access] = await Promise.all([getTranslations("requests"), getTranslations("plan"), supabase.from("sourcing_request_matches").select(`sourcing_requests(${requestColumns})`).eq("request_id", id).eq("supplier_id", supplier).maybeSingle(),
    supabase.from("messages").select("conversation_id, conversations!inner(supplier_id)").eq("request_id", id).eq("sender_side", "supplier").eq("conversations.supplier_id", supplier).limit(1).maybeSingle(), supabase.rpc("supplier_visibility", { p_supplier: supplier })]);
  if (found.error ?? sent.error ?? access.error) throw found.error ?? sent.error ?? access.error;
  const r = found.data?.sourcing_requests;
  if (!r) notFound();
  return (
    <Dashboard area="supplier" current="/supplier/requests">
      <Link className="link text-body-sm" href="/supplier/requests">{t("supplierTitle")}</Link>
      <h1 className="text-h1"><bdi>{r.product}</bdi></h1>
      <div className="dash-cols">
        <aside className="stack">
          <section className="action-card">
            {sent.data ? <><h2 className="text-h3">{t("youAnswered")}</h2><Link className="btn btn--primary btn--block" href={`/supplier/messages/${sent.data.conversation_id}`}>{t("openAnswer")}</Link></>
              : r.status === "closed" ? <Banner kind="info">{t("closedForSupplier")}</Banner> : access.data !== "public" ? <Banner kind="warning" action={membership.role === "owner" && <Link className="link" href="/supplier/plan">{p("goTo")}</Link>}>{t("needPlan")}</Banner>
              : <><h2 className="text-h3">{t("answer")}</h2><p className="text-body-sm is-secondary">{t("answerBody")}</p><MessageForm supplier={supplier} name="" request={r.id} signedIn /></>}
          </section>
        </aside>
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}><RequestDetails r={r} locale={locale} /><section className="stack"><h2 className="text-h3">{t("files")}</h2>{r.request_files.length ? <RequestFiles files={r.request_files} /> : <p className="is-muted">{t("noFiles")}</p>}</section></div>
      </div>
    </Dashboard>
  );
}
