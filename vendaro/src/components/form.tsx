"use client";
import { useTranslations } from "next-intl";
import { type ComponentProps, createContext, Fragment, type ReactNode, useActionState, useContext, useEffect, useId, useRef, useState } from "react";
import type { FormState } from "@/lib/action-result";
import { ErrorIcon } from "./icons";
import { Banner } from "./ui";

type Action = (state: FormState, form: FormData) => Promise<FormState>;
type ValidationKey = Parameters<ReturnType<typeof useTranslations<"validation">>>[0];
const FormContext = createContext<{ state: FormState; pending: boolean }>({ state: {}, pending: false });

/** A form that works before the scripts load, keeps what was typed and moves to the first mistake. */
export function Form({ action, hidden, saved, children }: { action: Action; hidden?: Record<string, string | undefined>; saved?: string; children: ReactNode }) {
  const [state, submit, pending] = useActionState(action, {});
  const ref = useRef<HTMLFormElement>(null);
  const t = useTranslations("errors");
  useEffect(() => {
    if (state.fields) ref.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [state]);
  return (
    <FormContext value={{ state, pending }}>
      <form ref={ref} action={submit} className="form" noValidate
        // React empties a form after every action, which would undo choices in selects and checkboxes. The fields keep their own values.
        onReset={(e) => e.preventDefault()} onSubmit={(e) => { if (pending) e.preventDefault(); }}>
        {state.error && <Banner kind="error">{t(state.error)}</Banner>}
        {state.saved && saved && !pending && <Banner kind="success">{saved}</Banner>}
        {Object.entries(hidden ?? {}).map(([k, v]) => v !== undefined && <input key={k} type="hidden" name={k} value={v} />)}
        <Fragment key={state.done}>{children}</Fragment>
      </form>
    </FormContext>
  );
}

/** Runs now, or once the mouse or finger is up. An error line that appears during a press moves the button away and the click is lost. */
let pressed = false;
if (typeof window !== "undefined") {
  window.addEventListener("pointerdown", () => { pressed = true; }, true);
  for (const e of ["pointerup", "pointercancel"]) window.addEventListener(e, () => { pressed = false; }, true);
}
function afterPress(run: () => void) {
  if (!pressed) return run();
  const done = () => { window.removeEventListener("pointerup", done); window.removeEventListener("pointercancel", done); setTimeout(run, 50); };
  window.addEventListener("pointerup", done); window.addEventListener("pointercancel", done);
}

function useField(name: string, initial: string, rule?: ValidationKey) {
  const { state } = useContext(FormContext);
  const t = useTranslations("validation");
  const [value, setValue] = useState(state.values?.[name] ?? initial);
  // What the person did since the last answer from the server wins over that answer.
  const [local, setLocal] = useState<{ after: FormState; error?: string }>();
  const key = local?.after === state ? local.error : state.fields?.[name];
  const check = (el: HTMLInputElement | HTMLTextAreaElement) => setLocal({ after: state, error: el.value && !el.validity.valid ? rule : undefined });
  return {
    value, setValue, error: key ? t(key as ValidationKey) : undefined,
    onChange: (el: HTMLInputElement | HTMLTextAreaElement) => { setValue(el.value); if (key && el.validity.valid) setLocal({ after: state }); },
    onBlur: (el: HTMLInputElement | HTMLTextAreaElement) => { if (el.value) afterPress(() => check(el)); },
  };
}

function Help({ id, error, help }: { id: string; error?: string; help?: string }) {
  if (error) return <span id={id} className="help help--error"><ErrorIcon size="sm" /><span>{error}</span></span>;
  return help ? <span id={id} className="help">{help}</span> : null;
}

type FieldProps = { name: string; label: string; help?: string; rule?: ValidationKey; initial?: string } & Omit<ComponentProps<"input">, "name" | "onChange" | "onBlur" | "value">;
export function Field({ name, label, help, rule, initial = "", ...input }: FieldProps) {
  const id = useId(), f = useField(name, initial, rule);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {/* An English address inside an Arabic page keeps its own order. */}
      <input dir={f.value ? "auto" : undefined} {...input} id={id} name={name} className="input" value={f.value} onChange={(e) => f.onChange(e.target)} onBlur={(e) => f.onBlur(e.target)}
        aria-invalid={f.error ? true : undefined} aria-describedby={f.error || help ? `${id}-help` : undefined} />
      <Help id={`${id}-help`} error={f.error} help={help} />
    </div>
  );
}

export function TextArea({ name, label, help, rule, maxLength, initial = "" }: { name: string; label: string; help?: string; rule?: ValidationKey; maxLength?: number; initial?: string }) {
  const id = useId(), f = useField(name, initial, rule);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea dir={f.value ? "auto" : undefined} id={id} name={name} className="input" maxLength={maxLength} value={f.value} onChange={(e) => f.onChange(e.target)}
        aria-invalid={f.error ? true : undefined} aria-describedby={f.error || help ? `${id}-help` : undefined} />
      <Help id={`${id}-help`} error={f.error} help={help} />
    </div>
  );
}

export function PasswordField({ isNew = false, replacing = false }: { isNew?: boolean; replacing?: boolean }) {
  const t = useTranslations("auth");
  const [shown, setShown] = useState(false);
  return (
    <div className="stack" style={{ "--gap": "0px" } as React.CSSProperties}>
      <Field name="password" label={replacing ? t("newPassword") : t("password")} type={shown ? "text" : "password"} dir="ltr" required
        autoComplete={isNew ? "new-password" : "current-password"} help={isNew ? t("passwordHelp") : undefined}
        rule={isNew ? "password" : "passwordRequired"} minLength={isNew ? 10 : undefined} />
      <label className="check"><input type="checkbox" checked={shown} onChange={(e) => setShown(e.target.checked)} />{t("showPassword")}</label>
    </div>
  );
}

export function CheckField({ name, initial = false, children }: { name: string; initial?: boolean; children: ReactNode }) {
  const { state } = useContext(FormContext);
  const t = useTranslations("validation");
  const id = useId();
  const [checked, setChecked] = useState(state.values ? state.values[name] === "on" : initial);
  const key = checked ? undefined : state.fields?.[name];
  return (
    <div className="field">
      <div className="check">
        <input id={id} type="checkbox" name={name} checked={checked} onChange={(e) => setChecked(e.target.checked)} aria-invalid={key ? true : undefined} aria-describedby={key ? `${id}-help` : undefined} />
        <label htmlFor={id}>{children}</label>
      </div>
      <Help id={`${id}-help`} error={key ? t(key as ValidationKey) : undefined} />
    </div>
  );
}

export function SelectField({ name, label, initial, options, placeholder, help }: { name: string; label: string; initial: string; options: { value: string; label: string }[]; placeholder?: string; help?: string }) {
  const id = useId(), f = useField(name, initial);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} className="input" value={f.value} onChange={(e) => f.setValue(e.target.value)}
        aria-invalid={f.error ? true : undefined} aria-describedby={f.error || help ? `${id}-help` : undefined}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Help id={`${id}-help`} error={f.error} help={help} />
    </div>
  );
}

export function CheckGroup({ name, legend, initial, options }: { name: string; legend: string; initial: string[]; options: { value: string; label: string }[] }) {
  const { state } = useContext(FormContext);
  const [chosen, setChosen] = useState(state.values?.[name]?.split(",") ?? initial);
  return (
    <fieldset className="group">
      <legend className="text-label">{legend}</legend>
      <div className="checks">
        {options.map((o) => (
          <label key={o.value} className="check">
            <input type="checkbox" name={name} value={o.value} checked={chosen.includes(o.value)}
              onChange={(e) => setChosen(e.target.checked ? [...chosen, o.value] : chosen.filter((v) => v !== o.value))} />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Submit({ children, kind = "primary", block = false, disabled, intent }: { children: ReactNode; kind?: "primary" | "secondary" | "danger"; block?: boolean; disabled?: boolean; intent?: string }) {
  const { pending } = useContext(FormContext);
  return (
    <button type="submit" name={intent && "intent"} value={intent} className={`btn btn--${kind}${block ? " btn--block" : ""}`} aria-busy={pending || undefined} disabled={disabled}>
      {pending && <span className="spinner" aria-hidden="true" />}{children}
    </button>
  );
}
