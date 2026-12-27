import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { Field, Form, SelectField, Submit } from "@/components/form";
import { FormDialog } from "@/components/form-dialog";
import { CalendarIcon } from "@/components/icons";
import { Pager, paging, Table } from "@/components/list";
import { DateTimeText, Empty, Tag } from "@/components/ui";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cancelSlot, openSlots } from "@/lib/admin-actions";
import { pickName } from "@/lib/names";
import { pageMeta } from "@/lib/page-meta";
import { requireSession } from "@/lib/session";
import { db } from "@/lib/supabase";
import { isoDay } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/admin/interviews">): Promise<Metadata> {
  const t = await getTranslations("nav");
  return pageMeta((await params).locale as Locale, "/admin/interviews", t("interviews"), false);
}
export default async function Page({ searchParams }: PageProps<"/[locale]/admin/interviews">) {
  await requireSession("admin", "/admin/interviews");
  const { page, from, to } = paging((await searchParams).page);
  const supabase = await db(), now = new Date().toISOString();
  const booking = "applications!inner(id, status, suppliers(supplier_texts(locale, display_name)))" as const;
  const [t, n, i, c, locale, upcoming, past] = await Promise.all([
    getTranslations("admin"), getTranslations("nav"), getTranslations("interview"), getTranslations("common"), getLocale(),
    supabase.from("interview_slots").select(`id, starts_at, minutes, method, interview_bookings(cancelled_at, ${booking})`, { count: "exact" }).is("cancelled_at", null).gte("starts_at", now).order("starts_at").order("id").range(from, to),
    // Held, but not recorded yet.
    supabase.from("interview_bookings").select(`id, interview_slots!inner(id, starts_at), ${booking}`).is("cancelled_at", null).eq("applications.status", "interview").lt("interview_slots.starts_at", now).limit(50),
  ]);
  if (past.error) throw past.error;
  if (upcoming.error && upcoming.error.code !== "PGRST103") throw upcoming.error;
  const company = (a: { id: string; suppliers: { supplier_texts: { locale: string; display_name: string | null }[] } }) => {
    const name = pickName(a.suppliers.supplier_texts, locale);
    return <Link className="link" href={`/admin/applications/${a.id}`}><bdi lang={name?.lang}>{name?.text ?? t("noName")}</bdi></Link>;
  };
  const cancel = (id: string) => <FormDialog small action={cancelSlot} hidden={{ id }} open={t("cancelSlot")} title={t("cancelSlotTitle")} body={t("cancelSlotBody")} keep={t("keepSlot")} confirm={t("cancelSlot")} />;
  const slots = upcoming.data ?? [];
  return (
    <Dashboard area="admin" current="/admin/interviews">
      <div className="stack"><h1 className="text-h1">{n("interviews")}</h1><p className="is-secondary">{c("cairoTime")}</p></div>
      {past.data.length > 0 && (
        <section className="stack">
          <h2 className="text-h2">{t("past")}</h2>
          <Table label={t("past")} head={[t("company"), t("when"), t("action")]}>
            {past.data.map((b) => <tr key={b.id}><td>{company(b.applications)}</td><td><DateTimeText value={b.interview_slots.starts_at} /></td><td>{cancel(b.interview_slots.id)}</td></tr>)}
          </Table>
        </section>
      )}
      <section className="stack">
        <h2 className="text-h2">{t("upcoming")}</h2>
        {!slots.length ? <Empty icon={<CalendarIcon size="lg" />} title={t("noUpcoming")} body={t("noUpcomingBody")} level="h2" /> : (
          <Table label={t("upcoming")} head={[t("when"), t("slotMethod"), t("bookedBy"), t("action")]}>
            {slots.map((s) => {
              const booked = s.interview_bookings.find((b) => !b.cancelled_at);
              return <tr key={s.id}><td><DateTimeText value={s.starts_at} /></td><td>{i(s.method as "call")}{", "}{i("minutes", { n: s.minutes })}</td><td>{booked ? company(booked.applications) : <Tag>{t("free")}</Tag>}</td><td>{cancel(s.id)}</td></tr>;
            })}
          </Table>
        )}
        <Pager path="/admin/interviews" page={page} total={upcoming.count ?? 0} />
      </section>
      <section className="stack">
        <h2 className="text-h2">{t("openTimes")}</h2>
        <Form action={openSlots} saved={t("slotsSaved")}>
          <div className="pair">
            <Field name="day" type="date" label={t("slotDay")} initial={isoDay(1)} />
            <Field name="time" type="time" label={t("slotTime")} initial="10:00" />
            <Field name="count" inputMode="numeric" dir="ltr" label={t("slotCount")} initial="4" />
            <Field name="minutes" inputMode="numeric" dir="ltr" label={t("slotMinutes")} initial="30" />
          </div>
          <SelectField name="method" label={t("slotMethod")} initial="video" options={(["video", "call", "visit"] as const).map((v) => ({ value: v, label: i(v) }))} />
          <Field name="place" label={t("slotPlace")} help={t("slotPlaceHelp")} maxLength={500} />
          <Submit>{t("openButton")}</Submit>
        </Form>
      </section>
    </Dashboard>
  );
}
