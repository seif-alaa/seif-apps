"use client";
import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, useId, useRef } from "react";
import { Form, Submit } from "./form";
import { CloseIcon } from "./icons";

type Props = Pick<ComponentProps<typeof Form>, "action" | "hidden"> & { open: string; title: string; body: string; keep: string; confirm: string; small?: boolean; children?: ReactNode };
/** A button that asks before it acts. The dialog holds the form. */
export function FormDialog({ action, hidden, open, title, body, keep, confirm, small, children }: Props) {
  const c = useTranslations("common");
  const dialog = useRef<HTMLDialogElement>(null);
  const id = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className={`btn btn--secondary${small ? " btn--sm" : ""}`} style={{ justifySelf: "start" }} onClick={() => dialog.current?.showModal()}>{open}</button>
      <dialog ref={dialog} className="dialog" aria-labelledby={id}>
        <div className="dialog-head">
          <h2 id={id} className="text-h3">{title}</h2>
          <button type="button" className="icon-btn" aria-label={c("close")} onClick={close}><CloseIcon /></button>
        </div>
        <div className="dialog-body">
          <p className="text-body-sm is-secondary">{body}</p>
          <Form action={action} hidden={hidden}>
            {children}
            <div className="dialog-foot" style={{ padding: 0 }}>
              <button type="button" className="btn btn--secondary" onClick={close}>{keep}</button>
              <Submit kind="danger">{confirm}</Submit>
            </div>
          </Form>
        </div>
      </dialog>
    </>
  );
}
