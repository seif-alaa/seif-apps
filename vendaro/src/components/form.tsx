"use client";
import { useTranslations } from "next-intl";
import { type ComponentProps, createContext, type ReactNode, useActionState, useContext, useEffect, useId, useRef, useState } from "react";
import type { FormState } from "@/lib/actions";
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
      <form ref={ref} action={submit} className="form" noValidate onSubmit={(e) => { if (pending) e.preventDefault(); }}>
        {state.error && <Banner kind="error">{t(state.error)}</Banner>}
        {state.saved && saved && !pending && <Banner kind="success">{saved}</Banner>}
        {Object.entries(hidden ?? {}).map(([k, v]) => v !== undefined && <input key={k} type="hidden" name={k} value={v} />)}
        {children}
      </form>
    </FormContext>
  );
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
    onBlur: (el: HTMLInputElement | HTMLTextAreaElement) => { if (el.value) check(el); },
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
      <input {...input} id={id} name={name} className="input" value={f.value} onChange={(e) => f.onChange(e.target)} onBlur={(e) => f.onBlur(e.target)}
        aria-invalid={f.error ? true : undefined} aria-describedby={f.error || help ? `${id}-help` : undefined} />
      <Help id={`${id}-help`} error={f.error} help={help} />
    </div>
  );
}

export function TextArea({ name, label, help, rule, maxLength }: { name: string; label: string; help?: string; rule?: ValidationKey; maxLength?: number }) {
  const id = useId(), f = useField(name, "", rule);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} name={name} className="input" maxLength={maxLength} value={f.value} onChange={(e) => f.onChange(e.target)}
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

export function CheckField({ name, children }: { name: string; children: ReactNode }) {
  const { state } = useContext(FormContext);
  const t = useTranslations("validation");
  const id = useId();
  const [checked, setChecked] = useState(state.values?.[name] === "on");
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

export function SelectField({ name, label, initial, options }: { name: string; label: string; initial: string; options: { value: string; label: string }[] }) {
  const id = useId(), f = useField(name, initial);
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} className="input" value={f.value} onChange={(e) => f.setValue(e.target.value)}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </div>
  );
}

export function Submit({ children, kind = "primary", block = false }: { children: ReactNode; kind?: "primary" | "secondary" | "danger"; block?: boolean }) {
  const { pending } = useContext(FormContext);
  return (
    <button type="submit" className={`btn btn--${kind}${block ? " btn--block" : ""}`} aria-busy={pending || undefined}>
      {pending && <span className="spinner" aria-hidden="true" />}{children}
    </button>
  );
}
