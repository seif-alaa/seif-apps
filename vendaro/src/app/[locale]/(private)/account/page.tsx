import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DeleteAccount } from "@/components/delete-account";
import { CheckField, Field, Form, SelectField, Submit } from "@/components/form";
import { Shell } from "@/components/shell";
import { Banner, DateText } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cancelDeletion, saveDetails, signOut } from "@/lib/actions";
import { savePreferences } from "@/lib/message-actions";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";

export async function generateMetadata({ params }: PageProps<"/[locale]/account">): Promise<Metadata> {
  const t = await getTranslations("account");
  return pageMeta((await params).locale as Locale, "/account", t("title"), false);
}

export default async function Page() {
  const session = await requireSession("buyer", "/account");
  const supabase = await db();
  const [t, a, c, accepted, deletion, off] = await Promise.all([
    getTranslations("account"), getTranslations("auth"), getTranslations("common"),
    supabase.from("terms_acceptances").select("accepted_at").eq("user_id", session.id).eq("kind", "terms").order("accepted_at", { ascending: false }).limit(1).single(),
    supabase.from("account_deletion_requests").select("requested_at").eq("user_id", session.id).eq("status", "pending").maybeSingle(),
    supabase.from("notification_preferences").select("topic").eq("channel", "email").eq("enabled", false),
  ]);
  if (off.error) throw off.error;
  const topics = (["messages", "saved", "requests"] as const).filter((x) => x !== "requests" || session.membership);
  if (accepted.error ?? deletion.error) throw accepted.error ?? deletion.error;
  const p = session.profile;
  return (
    <Shell>
      <div className="page">
        <div className="settings">
          <h1 className="text-h1">{t("title")}</h1>
          <section>
            <h2 className="text-h2">{t("detailsTitle")}</h2>
            <p>{t("email")}: <bdi className="num" dir="ltr">{session.email}</bdi></p>
            <Form action={saveDetails} saved={t("saved")}>
              <Field name="name" label={a("name")} help={a("nameHelp")} rule="name" autoComplete="name" maxLength={80} initial={p.display_name ?? ""} required />
              <Field name="company" label={t("company")} help={t("companyHelp")} autoComplete="organization" maxLength={120} initial={p.company_name ?? ""} />
              <Field name="phone" type="tel" dir="ltr" label={t("phone")} help={t("phoneHelp")} rule="phone" pattern="\+?[0-9 \(\)\-]{6,24}" autoComplete="tel" initial={p.phone ?? ""} />
              {/* Each language is written in its own name, whatever the page language. */}
              <SelectField name="locale" label={t("language")} initial={p.locale} options={(await supabase.from("languages").select("code, name").order("code", { ascending: false })).data?.map((l) => ({ value: l.code, label: l.name })) ?? []} />
              <Submit>{c("save")}</Submit>
            </Form>
          </section>
          <section id="notifications">
            <h2 className="text-h2">{t("emailsTitle")}</h2>
            <p className="is-secondary">{t("emailsBody")}</p>
            <Form action={savePreferences} saved={t("emailsSaved")} hidden={Object.fromEntries(topics.map((x) => [`has_${x}`, "1"]))}>
              <div>{topics.map((x) => <CheckField key={x} name={x} initial={!off.data.some((o) => o.topic === x)}>{t(`emails_${x}`)}</CheckField>)}</div>
              <Submit kind="secondary">{t("emailsSave")}</Submit>
            </Form>
          </section>
          <section>
            <h2 className="text-h2">{t("sellTitle")}</h2>
            <p className="is-secondary">{t("sellBody")}</p>
            <div className="row"><Link className="btn btn--secondary" href={session.membership ? "/supplier" : "/supplier/start"}>{session.membership ? t("openSupplier") : t("sellButton")}</Link></div>
          </section>
          <section>
            <h2 className="text-h2">{t("termsTitle")}</h2>
            <p>{t.rich("termsAccepted", { date: () => <DateText value={accepted.data!.accepted_at} /> })}</p>
          </section>
          <section>
            <h2 className="text-h2">{t("deleteTitle")}</h2>
            {deletion.data ? (
              <>
                <Banner kind="warning" title={t("deletePendingTitle")}>{t.rich("deletePendingBody", { date: () => <DateText value={deletion.data!.requested_at} /> })}</Banner>
                <Form action={cancelDeletion}><Submit kind="secondary">{t("deleteCancel")}</Submit></Form>
              </>
            ) : (
              <><p className="is-secondary">{t("deleteBody")}</p><DeleteAccount /></>
            )}
          </section>
          <form action={signOut}><button className="btn btn--secondary">{t("signOut")}</button></form>
        </div>
      </div>
    </Shell>
  );
}
