import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { FileUpload } from "@/components/file-upload";
import { FormDialog } from "@/components/form-dialog";
import { RefreshOnNews } from "@/components/live";
import { requestColumns, RequestDetails, RequestFiles, RequestState } from "@/components/requests";
import { Shell } from "@/components/shell";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getSupplier } from "@/lib/catalog";
import { closeRequest } from "@/lib/message-actions";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/requests/[id]">): Promise<Metadata> {
  const t = await getTranslations("requests");
  return pageMeta((await params).locale as Locale, "/requests", t("title"), false);
}
export default async function Page({ params, searchParams }: PageProps<"/[locale]/requests/[id]">) {
  const { id } = await params, session = await requireSession("buyer", `/requests/${id}`), locale = await getLocale();
  if (!isId(id)) notFound();
  const supabase = await db();
  const [t, c, found, answers] = await Promise.all([getTranslations("requests"), getTranslations("common"), supabase.from("sourcing_requests").select(requestColumns).eq("id", id).eq("buyer_id", session.id).maybeSingle(),
    supabase.from("messages").select("conversation_id, conversations!inner(supplier_id, buyer_id)").eq("request_id", id).eq("sender_side", "supplier").eq("conversations.buyer_id", session.id).order("created_at")]);
  if (found.error ?? answers.error) throw found.error ?? answers.error;
  const r = found.data;
  if (!r) notFound();
  const from = [...new Map(answers.data!.map((a) => [a.conversation_id, a.conversations.supplier_id])).entries()];
  const names = await Promise.all(from.map(([, s]) => getSupplier(s, locale).catch(() => null)));
  const open = r.status !== "closed";
  return (
    <Shell tab="none">
      <RefreshOnNews />
      <div className="page listing limit-page">
        <Link className="link text-body-sm" href="/requests">{t("title")}</Link>
        <div className="row"><h1 className="text-h1"><bdi>{r.product}</bdi></h1><RequestState status={r.status} answers={from.length} /></div>
        {(await searchParams).sent && open && !from.length && <Banner kind="success" title={t("sentTitle")}>{t("sentBody")}</Banner>}
        {from.length > 0 && (
          <section className="panel" aria-labelledby="answers"><div className="panel-head"><h2 id="answers" className="text-h3">{t("answers")}</h2></div>
            <ul className="lines">{from.map(([conversation], i) => <li key={conversation}><bdi lang={names[i]?.nameLocale ?? undefined}>{names[i]?.name ?? t("aSupplier")}</bdi><Link className="btn btn--secondary btn--sm" href={`/messages/${conversation}`}>{t("openAnswer")}</Link></li>)}</ul></section>
        )}
        {open && !from.length && <p className="is-secondary">{r.status === "matched" ? t("matchedBody") : t("openBody")}</p>}
        <RequestDetails r={r} locale={locale} />
        <section className="stack"><h2 className="text-h3">{t("files")}</h2>
          {open && <p className="is-secondary">{t("filesHelp")}</p>}
          <RequestFiles files={r.request_files} own={open} />
          {open ? r.request_files.length < 5 && <FileUpload target="request" request={r.id} label={t("files")} /> : !r.request_files.length && <p className="is-muted">{t("noFiles")}</p>}
        </section>
        {open && <FormDialog action={closeRequest} hidden={{ id }} open={t("close")} title={t("closeTitle")} body={t("closeBody")} keep={c("cancel")} confirm={t("close")} />}
      </div>
    </Shell>
  );
}
