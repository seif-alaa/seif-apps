import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Documents } from "@/components/application-view";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, Submit, TextArea } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { Table } from "@/components/list";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { acceptChange, refuseChange } from "@/lib/admin-actions";
import { isId, pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/changes/[id]">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/changes", t("changes"), false);
}
export default async function Page({ params }: PageProps<"/[locale]/admin/changes/[id]">) {
  const { id } = await params;
  await requireSession("admin", `/admin/changes/${id}`);
  if (!isId(id)) notFound();
  const supabase = await db();
  const [t, a, tr, locale, found, documents] = await Promise.all([getTranslations("admin"), getTranslations("application"), getTranslations("track"), getLocale(),
    supabase.from("supplier_change_requests").select("*, suppliers(track, supplier_texts(locale, display_name), supplier_private(legal_name, factory_address))").eq("id", id).maybeSingle(),
    supabase.from("supplier_documents").select("id, kind, status, uploaded_at").eq("change_request_id", id).order("uploaded_at")]);
  if (found.error ?? documents.error) throw found.error ?? documents.error;
  const r = found.data;
  if (!r) notFound();
  const name = pickName(r.suppliers.supplier_texts, locale), live = r.suppliers.supplier_private, pending = r.status === "pending";
  const track = (v: string | null) => v && tr(v as "own_factory");
  const rows = ([[a("legalName"), live?.legal_name, r.legal_name], [a("track"), track(r.suppliers.track), track(r.track)], [a("factoryAddress"), live?.factory_address, r.factory_address]] as const).filter(([, , after]) => after);
  return (
    <Dashboard area="admin" current="/admin/changes">
      <h1 className="text-h1"><Link href={`/admin/suppliers/${r.supplier_id}`} style={{ textDecoration: "none" }}><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></Link></h1>
      {!pending && <Banner kind="info">{t("changeDone")}</Banner>}
      <div className="dash-cols">
        {pending && (
          <aside className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
            <section className="action-card">
              <h2 className="text-h3">{t("review")}</h2>
              <Form action={acceptChange} hidden={{ id }}><Field name="recheckOn" type="date" label={t("recheckOn")} help={t("recheckHelp")} /><Submit block>{t("approveChange")}</Submit></Form>
            </section>
            <FormDialog action={refuseChange} hidden={{ id }} open={t("rejectChange")} title={t("rejectChangeTitle")} body={t("rejectChangeBody")} keep={t("keepReviewing")} confirm={t("rejectChange")}><TextArea name="reason" label={t("why")} maxLength={1000} /></FormDialog>
          </aside>
        )}
        <div className="stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
          {/* After the decision the live value is no longer the one this was compared with. */}
          {rows.length > 0 && <Table label={t("proposed")} head={pending ? [t("detail"), t("now"), t("proposed")] : [t("detail"), t("proposed")]}>
            {rows.map(([what, before, after]) => <tr key={what}><td>{what}</td>{pending && <td className="prose"><bdi>{before ?? t("notSet")}</bdi></td>}<td className="prose"><bdi>{after}</bdi></td></tr>)}
          </Table>}
          {documents.data!.length > 0 && <section className="panel"><div className="panel-head"><h2 className="text-h3">{t("newDocuments")}</h2></div><Documents documents={documents.data!} /></section>}
        </div>
      </div>
    </Dashboard>
  );
}
