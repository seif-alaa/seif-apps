import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { UserXIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { DateText, Empty } from "@/components/ui";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin">): Promise<Metadata> {
  return pageMeta((await params).locale as Locale, "/admin", undefined, false);
}
export default async function Page() {
  await requireSession("admin", "/admin");
  const t = await getTranslations("admin");
  const supabase = await db();
  const { data: requests, error } = await supabase.from("account_deletion_requests").select("id, user_id, reason, requested_at").eq("status", "pending").order("requested_at").limit(100);
  if (error) throw error;
  const people = await supabase.from("profiles").select("id, display_name").in("id", requests.map((r) => r.user_id));
  if (people.error) throw people.error;
  const names = new Map(people.data.map((p) => [p.id, p.display_name]));
  return (
    <Shell footer={false}>
      <div className="page section stack" style={{ "--gap": "var(--space-6)" } as React.CSSProperties}>
        <h1 className="text-h1">{t("title")}</h1>
        <h2 className="text-h2">{t("deletionTitle")}</h2>
        {requests.length === 0
          ? <Empty icon={<UserXIcon size="lg" />} title={t("deletionEmpty")} body={t("deletionEmptyBody")} />
          : (
            <div className="panel table-scroll" tabIndex={0} role="region" aria-label={t("deletionTitle")}>
              <table className="table">
                <thead><tr><th>{t("person")}</th><th>{t("asked")}</th><th>{t("reason")}</th></tr></thead>
                <tbody>{requests.map((r) => (
                  <tr key={r.id}>
                    <td><bdi>{names.get(r.user_id) ?? t("noName")}</bdi></td>
                    <td><DateText value={r.requested_at} /></td>
                    <td style={{ whiteSpace: "normal" }}><bdi>{r.reason ?? t("noReason")}</bdi></td>
                  </tr>))}
                </tbody>
              </table>
            </div>
          )}
      </div>
    </Shell>
  );
}
