import { getLocale, getTranslations } from "next-intl/server";
import { getSupplier } from "@/lib/catalog";
import { readDrafts } from "@/lib/drafts";
import { discardDrafts } from "@/lib/message-actions";
import { Banner } from "./ui";

/** On the sign-in and sign-up pages: what we kept, and a way to throw it away on a shared computer. */
export async function SavedDrafts() {
  const drafts = await readDrafts().catch(() => []);
  if (!drafts.length) return null;
  const [t, locale] = await Promise.all([getTranslations("messages"), getLocale()]), only = drafts.length === 1 ? drafts[0]! : null;
  const name = only?.kind === "message" ? (await getSupplier(only.data.supplier, locale).catch(() => null))?.name : null;
  return (
    <Banner kind="info" title={only?.kind === "request" ? t("keptRequest") : name ? t("keptFor", { name }) : t("kept", { n: drafts.length })}
      action={<form action={discardDrafts}><button className="link" style={{ background: "none", border: 0 }}>{t("discard")}</button></form>}>{t("keptBody")}</Banner>
  );
}
