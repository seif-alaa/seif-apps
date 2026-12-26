import { getTranslations } from "next-intl/server";
import { db } from "@/lib/supabase";
import { Shell } from "./shell";
import { Banner } from "./ui";

export async function LegalPage({ kind }: { kind: "terms" | "privacy" }) {
  const t = await getTranslations("legal");
  const { data, error } = await (await db()).from("current_legal_documents").select("version").eq("kind", kind).single();
  if (error) throw error;
  return (
    <Shell>
      <div className="page settings">
        <h1 className="text-h1">{kind === "terms" ? t("termsTitle") : t("privacyTitle")}</h1>
        <Banner kind="warning" title={t("draftTitle")}>{t("draftBody")}</Banner>
        <p className="is-secondary">{t("version", { version: data.version ?? "" })}</p>
      </div>
    </Shell>
  );
}
