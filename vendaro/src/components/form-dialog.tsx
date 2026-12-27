"use client";
import { useTranslations } from "next-intl";
import { type ComponentProps, type ReactNode, type RefObject, useId, useRef } from "react";
import { Form, Submit } from "./form";
import { CloseIcon } from "./icons";

type Props = Pick<ComponentProps<typeof Form>, "action" | "hidden"> & { open?: string; title: string; body: string; keep: string; confirm: string; small?: boolean; children?: ReactNode; ref?: RefObject<HTMLDialogElement | null>; kind?: "danger" | "primary" };
/** A button that asks before it acts. The dialog holds the form. Without open there is no button: something else opens it through ref. */
export function FormDialog({ action, hidden, open, title, body, keep, confirm, small, children, ref, kind = "danger" }: Props) {
  const c = useTranslations("common");
  const own = useRef<HTMLDialogElement>(null), dialog = ref ?? own;
  const id = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      {open && <button type="button" className={`btn btn--secondary${small ? " btn--sm" : ""}`} style={{ justifySelf: "start" }} onClick={() => dialog.current?.showModal()}>{open}</button>}
      <dialog ref={dialog} className="dialog" aria-labelledby={id}>
        <div className="dialog-head">
          <h2 id={id} className="text-h3">{title}</h2>
          <button type="button" className="icon-btn" aria-label={c("close")} onClick={close}><CloseIcon /></button>
        </div>
        <div className="dialog-body">
          <p className="text-body-sm is-secondary">{body}</p>
          <Form action={async (state, form) => { const next = await action(state, form); if (next.saved) close(); return next; }} hidden={hidden}>
            {children}
            <div className="dialog-foot" style={{ padding: 0 }}>
              <button type="button" className="btn btn--secondary" onClick={close}>{keep}</button>
              <Submit kind={kind}>{confirm}</Submit>
            </div>
          </Form>
        </div>
      </dialog>
    </>
  );
}
