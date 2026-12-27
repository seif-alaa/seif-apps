import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { removeFile } from "@/lib/supplier-actions";
import type { Loaded } from "@/lib/application";
import { label } from "@/lib/names";
import { CheckIcon, CloseIcon, RemoveIcon, WarningIcon } from "./icons";
import { DateText, DateTimeText, Details, Tag } from "./ui";

type State = "done" | "current" | "upcoming" | "problem" | "rejected";

/** dates: only facts, for admins. Without it, open steps speak to the supplier. */
export function Progress({ data, dates = false }: { data: Loaded; dates?: boolean }) {
  const t = useTranslations("progress");
  const { application: a, checks, interview, openRequest } = data;
  const day = (value: string | null) => (value ? <DateText value={value} /> : null);
  const at = a.status === "rejected" ? a.rejected_from : a.status === "draft" ? "applied" : a.status;
  const position = at === "applied" ? 0 : at === "interview" ? 1 : at === "quality_check" ? 2 : 3;
  // "Applied" is finished as soon as the application is sent; the wait is then for the interview.
  const now = a.status === "applied" ? 1 : a.status === "quality_check" && checks.quality_passed_on ? 3 : position;
  const waiting = [
    a.status === "draft" ? t("finish") : null,
    a.status === "interview" ? (interview ? t.rich("booked", { date: () => <DateTimeText value={interview.starts_at} /> }) : t("chooseTime")) : t("afterApply"),
    a.status === "quality_check" ? t("inQuality") : t("afterInterview"),
    a.status === "quality_check" ? t("deciding") : t("last"),
  ];
  const finished = [day(a.submitted_at), day(checks.interview_passed_on), day(checks.quality_passed_on), day(a.decided_at)];
  const steps = (["applied", "interview", "quality", "approved"] as const).map((name, i) => {
    let state: State = a.status === "approved" || i < now ? "done" : i === now ? "current" : "upcoming";
    let text = state === "done" ? finished[i] : state === "current" ? waiting[i] : i === 3 ? t("last") : waiting[i];
    if (a.status === "rejected") {
      state = i < position || (i === 0 && a.submitted_at && position > 0) ? "done" : i === position ? "rejected" : "upcoming";
      text = state === "done" ? finished[i] : state === "rejected" ? t("notPassed") : t("notReached");
    } else if (state === "current" && openRequest) {
      state = "problem"; text = t("needsYou");
    }
    const booked = name === "interview" && state === "current" && interview;
    return { name, state, text: dates && state !== "done" && state !== "rejected" && !booked ? null : text };
  });
  return (
    <ol className="steps" aria-label={t("label")}>
      {steps.map((s, i) => (
        <li key={s.name} className={`step is-${s.state}`} aria-current={s.state === "current" || s.state === "problem" ? "step" : undefined}>
          <span className="step-dot">{s.state === "done" ? <CheckIcon size="sm" /> : s.state === "problem" ? <WarningIcon size="sm" /> : s.state === "rejected" ? <CloseIcon size="sm" /> : i + 1}</span>
          <b>{t(s.name)}</b>
          {s.text && <span>{s.text}</span>}
        </li>
      ))}
    </ol>
  );
}

export function Photos({ photos, removable = false }: { photos: { id: string }[]; removable?: boolean }) {
  const t = useTranslations("files");
  return (
    <ul className="grid photos">
      {photos.map((p, i) => (
        <li key={p.id}>
          <a className="photo" href={`/api/files/photo/${p.id}`} target="_blank" rel="noreferrer"><Image src={`/api/files/photo/${p.id}`} alt={t("photo", { n: i + 1 })} fill unoptimized /></a>
          {removable && <Remove type="photo" id={p.id} name={t("photo", { n: i + 1 })} />}
        </li>
      ))}
    </ul>
  );
}
function Remove({ type, id, name }: { type: string; id: string; name: string }) {
  const t = useTranslations("files");
  return (
    <form action={removeFile}>
      <input type="hidden" name="type" value={type} /><input type="hidden" name="id" value={id} />
      <button className="icon-btn" aria-label={t("remove", { name })}><RemoveIcon /></button>
    </form>
  );
}
export type DocumentRow = Pick<Loaded["documents"][number], "id" | "kind" | "status" | "uploaded_at">;
export function Documents({ documents, removable = false }: { documents: DocumentRow[]; removable?: boolean }) {
  const t = useTranslations("files"), v = useTranslations("verification"), c = useTranslations("common");
  return (
    <ul className="lines">
      {documents.map((d) => {
        const name = t(d.kind as "other");
        return (
          <li key={d.id}>
            <span>{name}{" "}<span className="is-muted text-body-sm"><DateText value={d.uploaded_at} /></span></span>
            <span className="row">
              {d.status === "pending" && <Tag kind="warning">{v("inReview")}</Tag>}
              <a className="link" href={`/api/files/document/${d.id}`} target="_blank" rel="noreferrer" aria-label={t("openDocument", { name })}>{c("open")}</a>
              {removable && <Remove type="document" id={d.id} name={name} />}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** What the supplier wrote. The supplier and admins read the same page. */
export function Answers({ data, units }: { data: Loaded; units: Record<string, string> }) {
  const t = useTranslations("application"), tr = useTranslations("track"), locale = useLocale();
  const { application: a, details: d, track } = data;
  const own = track === "own_factory";
  const range = (from: number | null, to: number | null) => (from && to ? <span className="num" dir="ltr">{from === to ? from.toLocaleString("en") : `${from.toLocaleString("en")}–${to.toLocaleString("en")}`}</span> : null);
  const unit = units[a.unit] ?? "";
  const name = (l: string) => { const x = data.texts.find((n) => n.locale === l)?.display_name; return x ? <bdi lang={l}>{x}</bdi> : null; };
  const written = (v?: string | null) => (v ? <bdi>{v}</bdi> : null);
  const ltr = (v?: string | null) => (v ? <bdi className="num" dir="ltr">{v}</bdi> : null);
  const section = (title: string, content: React.ReactNode) => <section className="panel"><div className="panel-head"><h2 className="text-h3">{title}</h2></div>{content}</section>;
  const photos = (kind: string) => data.photos.filter((p) => p.kind === kind);
  return (
    <>
      {section(t("company"), <div className="panel-body"><Details rows={[
        [t("nameEn"), name("en")], [t("nameAr"), name("ar")], [t("legalName"), written(d?.legal_name)], [t("track"), track ? tr(track as "own_factory") : null], [t("city"), data.city ? label(data.city.names, locale) : null],
        [t("contactName"), written(d?.contact_name)], [t("contactEmail"), ltr(d?.contact_email)], [t("contactPhone"), ltr(d?.contact_phone)],
      ]} /></div>)}
      {section(t("production"), <div className="panel-body"><Details rows={[
        [t("categories"), data.categories.map((c) => label(c.names, locale)).join(locale === "ar" ? "، " : ", ")],
        [t("moqTitle"), a.moq_min && a.moq_max ? <>{range(a.moq_min, a.moq_max)}{" "}{unit}</> : null], [t("leadTitle"), range(a.lead_time_min_days, a.lead_time_max_days)],
        ...(own ? [[t("factoryAddress"), written(d?.factory_address)], [t("machines"), written(a.machines)], [t("capacity"), a.monthly_capacity ? <><span className="num" dir="ltr">{a.monthly_capacity.toLocaleString("en")}</span>{" "}{unit}</> : null]] as [string, React.ReactNode][]
          : [[t("sourcingMethod"), written(a.sourcing_method)], [t("makers"), written(a.makers)]] as [string, React.ReactNode][]),
      ]} /></div>)}
      {photos("sample").length > 0 && section(t("samplePhotos"), <div className="panel-body"><Photos photos={photos("sample")} /></div>)}
      {photos("factory").length > 0 && section(t("factoryPhotos"), <div className="panel-body"><Photos photos={photos("factory")} /></div>)}
      {data.documents.length > 0 && section(t("documents"), <Documents documents={data.documents} />)}
    </>
  );
}
