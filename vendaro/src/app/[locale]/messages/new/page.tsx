import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { MessageForm } from "@/components/message-form";
import { Shell } from "@/components/shell";
import { Banner } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { getProduct, getSupplier } from "@/lib/catalog";
import { readDrafts } from "@/lib/drafts";
import { isId } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { getSession } from "@/lib/session";

export async function generateMetadata({ params }: PageProps<"/[locale]/messages/new">): Promise<Metadata> {
  const t = await getTranslations("messages");
  return pageMeta((await params).locale as Locale, "/messages/new", t("newTitle"), false);
}
const reasons = ["supplierGone", "readOnly", "tooFast", "tooManyConversations", "unknown"] as const;
/** Where a kept message waits when it could not be sent after signing in. */
export default async function Page({ params, searchParams }: PageProps<"/[locale]/messages/new">) {
  const { locale } = await params, q = await searchParams, product = isId(q.product) ? q.product : null;
  const [t, session, s, p, drafts] = await Promise.all([getTranslations("messages"), getSession(), isId(q.supplier) ? getSupplier(q.supplier, locale) : null, product ? getProduct(product, locale) : null, readDrafts().catch(() => [])]);
  const draft = drafts.find((d) => d.kind === "message" && d.data.supplier === q.supplier && d.data.product === product), text = draft?.kind === "message" ? draft.data.body : undefined;
  return (
    <Shell footer={false}>
      <div className="narrow">
        <h1 className="text-h1">{s ? t.rich("messageTo", { name: () => <bdi lang={s.nameLocale ?? undefined}>{s.name}</bdi> }) : t("goneTitle")}</h1>
        {s ? <MessageForm supplier={s.id} name={s.name ?? ""} product={p && p.supplierId === s.id ? p : undefined} replyMinutes={s.replyMinutes} signedIn={!!session} initial={text} problem={reasons.find((r) => r === q.problem)} />
          : <><p>{t("goneBody")}</p>{text && <Banner kind="info" title={t("yourMessage")}><p className="prose"><bdi>{text}</bdi></p></Banner>}<div className="row"><Link className="btn btn--secondary" href="/suppliers">{t("findSuppliers")}</Link></div></>}
      </div>
    </Shell>
  );
}
