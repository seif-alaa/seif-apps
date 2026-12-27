import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Dashboard } from "@/components/dashboard";
import { CalendarIcon } from "@/components/icons";
import { SlotPicker } from "@/components/slot-picker";
import { Banner, DateTimeText, Empty } from "@/components/ui";
import { redirect } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { pageMeta } from "@/lib/page-meta";
import { ownApplication } from "@/lib/supplier-page";
import { db } from "@/lib/supabase";
import { dayOf, timeOf, weekdayOf } from "@/lib/time";

export async function generateMetadata({ params }: PageProps<"/[locale]/supplier/interview">): Promise<Metadata> {
  const t = await getTranslations("interview");
  return pageMeta((await params).locale as Locale, "/supplier/interview", t("title"), false);
}
export default async function Page() {
  const { data, locale } = await ownApplication("/supplier/interview");
  if (data.application.status !== "interview") return redirect({ href: "/supplier", locale });
  const [t, c, slots] = await Promise.all([getTranslations("interview"), getTranslations("common"), (await db()).rpc("available_interview_slots", { p_supplier: data.supplierId })]);
  if (slots.error) throw slots.error;
  const days = new Map<string, { day: string; title: string; slots: { id: string; time: string; method: string }[] }>();
  for (const s of slots.data) {
    const day = dayOf(s.starts_at);
    if (!days.has(day)) days.set(day, { day, title: `${weekdayOf(s.starts_at, locale)} \u2066${day.split("-").reverse().join("/")}\u2069`, slots: [] });
    days.get(day)!.slots.push({ id: s.id, time: timeOf(s.starts_at), method: `${t(s.method as "call")}, ${t("minutes", { n: s.minutes })}` });
  }
  return (
    <Dashboard area="supplier" current="/supplier">
      <div className="stack"><h1 className="text-h1">{t("title")}</h1><p className="is-secondary">{c("cairoTime")}</p></div>
      {data.interview && <Banner kind="info">{t.rich("current", { date: () => <DateTimeText value={data.interview!.starts_at} /> })}</Banner>}
      {days.size ? <SlotPicker days={[...days.values()]} /> : <Empty icon={<CalendarIcon size="lg" />} title={t("none")} body={t("noneBody")} />}
    </Dashboard>
  );
}
