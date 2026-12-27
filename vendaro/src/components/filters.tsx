"use client";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { CloseIcon, FilterIcon } from "./icons";

type Option = { value: string; label: string; n?: number };
export type Group = { legend: string } & (
  | { type: "one" | "many"; name: string; options: Option[] }
  | { type: "range"; from: string; to: string; decimal?: boolean; choose?: { name: string; label: string; options: Option[]; initial: string } });
type Values = Record<string, string>;

/** The filters. The address is the only place they are kept, so a link, the back button and a reload all work. */
export function Filters({ groups, values, keep, on, show }: { groups: Group[]; values: Values; keep: Values; on: number; show: string }) {
  const t = useTranslations("filters"), c = useTranslations("common");
  const router = useRouter(), path = usePathname();
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [draft, setDraft] = useState(values);
  // The address changed without us (back button, "Clear all"): follow it.
  const [seen, setSeen] = useState(values), [sent, setSent] = useState(values);
  const same = (a: Values, b: Values) => JSON.stringify(Object.entries(a).filter(([, v]) => v).sort()) === JSON.stringify(Object.entries(b).filter(([, v]) => v).sort());
  if (!same(seen, values)) {
    setSeen(values);
    if (!same(sent, values) && !pending) setDraft(values);
  }

  function change(next: Values, wait = 0) {
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      const query = Object.fromEntries(Object.entries({ ...keep, ...next }).filter(([, v]) => v));
      setSent(next);
      start(() => router.replace({ pathname: path, query }, { scroll: false }));
    }, wait);
  }
  const list = (name: string) => (draft[name] ?? "").split(",").filter(Boolean);
  const body = groups.map((g) => (
    <fieldset key={g.legend}>
      <legend>{g.legend}</legend>
      {g.type === "range" ? (
        <div className="stack" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>
          <div className="pair" style={{ gap: "var(--space-2)" }}>
            {([[g.from, c("from")], [g.to, c("to")]] as const).map(([name, text]) => (
              <input key={name} className="input num" name={name} inputMode={g.decimal ? "decimal" : "numeric"} dir={draft[name] ? "ltr" : undefined} autoComplete="off" placeholder={text} aria-label={`${g.legend}: ${text}`} value={draft[name] ?? ""} maxLength={12}
                onChange={(e) => change({ ...draft, [name]: e.target.value }, 500)} />
            ))}
          </div>
          {g.choose && (
            <select className="input" name={g.choose.name} aria-label={g.choose.label} value={draft[g.choose.name] || g.choose.initial}
              onChange={(e) => change({ ...draft, [g.choose!.name]: e.target.value })}>
              {g.choose.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          )}
        </div>
      ) : (
        <div>
          {g.options.map((o) => {
            const checked = g.type === "many" ? list(g.name).includes(o.value) : (draft[g.name] ?? "") === o.value;
            return (
              <label key={o.value} className="check">
                <input type={g.type === "many" ? "checkbox" : "radio"} name={g.name} value={o.value} checked={checked} disabled={o.n === 0 && !checked}
                  onChange={(e) => change({ ...draft, [g.name]: g.type === "one" ? o.value : (e.target.checked ? [...list(g.name), o.value] : list(g.name).filter((x) => x !== o.value)).join(",") })} />
                {o.label}{o.n !== undefined && <span className="n num">{o.n.toLocaleString("en")}</span>}
              </label>
            );
          })}
        </div>
      )}
    </fieldset>
  ));
  const hidden = Object.entries(keep).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />);
  const stop = (e: React.FormEvent) => e.preventDefault();
  return (
    <>
      <form className="filters only-desktop" method="get" aria-label={t("title")} onSubmit={stop}>
        {hidden}{body}
        <noscript><button className="btn btn--secondary btn--block">{t("apply")}</button></noscript>
      </form>
      <div className="only-mobile" style={{ justifyContent: "start" }}>
        <button type="button" className="chip" aria-haspopup="dialog" onClick={() => dialog.current?.showModal()}>{on ? t("titleOn", { n: on }) : t("title")}<FilterIcon size="sm" /></button>
      </div>
      <dialog ref={dialog} className="dialog" aria-label={t("title")}>
        <div className="dialog-head">
          <h2 className="text-h3">{t("title")}</h2>
          <button type="button" className="icon-btn" aria-label={c("close")} onClick={() => dialog.current?.close()}><CloseIcon /></button>
        </div>
        <form className="dialog-body filters-sheet" onSubmit={stop}><div className="filters" style={{ border: 0, padding: 0 }}>{body}</div></form>
        <div className="dialog-foot">
          <button type="button" className="btn btn--quiet" onClick={() => change({})}>{c("clear")}</button>
          <button type="button" className="btn btn--primary" aria-busy={pending || undefined} onClick={() => dialog.current?.close()}>{pending && <span className="spinner" aria-hidden="true" />}{show}</button>
        </div>
      </dialog>
    </>
  );
}

export function SortSelect({ value, options, keep }: { value: string; options: Option[]; keep: Values }) {
  const t = useTranslations("filters"), router = useRouter(), path = usePathname();
  const [pending, start] = useTransition();
  return (
    <label className="row text-label" style={{ "--gap": "var(--space-2)" } as React.CSSProperties}>{t("sort")}
      <select className="input" style={{ width: "auto" }} defaultValue={value} key={value} aria-busy={pending || undefined}
        onChange={(e) => { const sort = e.target.value; start(() => router.replace({ pathname: path, query: { ...keep, ...(sort === options[0]?.value ? {} : { sort }) } }, { scroll: false })); }}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}
