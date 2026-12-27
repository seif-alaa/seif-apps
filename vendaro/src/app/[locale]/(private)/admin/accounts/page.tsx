import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { UserXIcon } from "@/components/icons";
import { FormDialog } from "@/components/form-dialog";
import { Table } from "@/components/list";
import { DateText, Empty } from "@/components/ui";
import type { Locale } from "@/i18n/routing";
import { deleteAccount } from "@/lib/admin-actions";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/accounts">): Promise<Metadata> {
  const t = await getTranslations("admin");
  return pageMeta((await params).locale as Locale, "/admin/accounts", t("deletionTitle"), false);
}
export default async function Page() {
  await requireSession("admin", "/admin/accounts");
  const t = await getTranslations("admin");
  const supabase = await db();
  const { data: requests, error } = await supabase.from("account_deletion_requests").select("id, user_id, reason, requested_at").eq("status", "pending").order("requested_at").limit(100);
  if (error) throw error;
  const people = await supabase.from("profiles").select("id, display_name").in("id", requests.map((r) => r.user_id));
  if (people.error) throw people.error;
  const members = await supabase.from("supplier_members").select("user_id").eq("role", "owner").in("user_id", requests.map((r) => r.user_id));
  if (members.error) throw members.error;
  const owners = new Set(members.data.map((m) => m.user_id)), names = new Map(people.data.map((p) => [p.id, p.display_name]));
  return (
    <Dashboard area="admin" current="/admin/accounts">
      <h1 className="text-h1">{t("deletionTitle")}</h1>
      {!requests.length ? <Empty icon={<UserXIcon size="lg" />} title={t("deletionEmpty")} body={t("deletionEmptyBody")} /> : (
        <Table label={t("deletionTitle")} head={[t("person"), t("when"), t("reason"), t("action")]}>
          {requests.map((r) => <tr key={r.id}><td><bdi>{names.get(r.user_id) ?? t("noName")}</bdi></td><td><DateText value={r.requested_at} /></td><td className="prose" style={{ minWidth: 180 }}><bdi>{r.reason ?? t("noReason")}</bdi></td>
            <td><FormDialog small action={deleteAccount} hidden={{ id: r.id }} open={t("deleteAccount")} title={t("deleteAccountTitle", { name: names.get(r.user_id) ?? t("noName") })} body={t(owners.has(r.user_id) ? "deleteOwnerBody" : "deleteAccountBody")} keep={t("keepAccount")} confirm={t("deleteAccount")} /></td></tr>)}
        </Table>
      )}
    </Dashboard>
  );
}
