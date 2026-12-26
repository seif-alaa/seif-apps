"use client";
import { useTranslations } from "next-intl";
import { useId, useRef } from "react";
import { requestDeletion } from "@/lib/actions";
import { Form, Submit, TextArea } from "./form";
import { CloseIcon } from "./icons";

export function DeleteAccount() {
  const t = useTranslations("account"), c = useTranslations("common");
  const dialog = useRef<HTMLDialogElement>(null);
  const title = useId();
  const close = () => dialog.current?.close();
  return (
    <>
      <button type="button" className="btn btn--secondary" style={{ justifySelf: "start" }} onClick={() => dialog.current?.showModal()}>{t("deleteButton")}</button>
      <dialog ref={dialog} className="dialog" aria-labelledby={title}>
        <div className="dialog-head">
          <h2 id={title} className="text-h3">{t("deleteConfirmTitle")}</h2>
          <button type="button" className="icon-btn" aria-label={c("close")} onClick={close}><CloseIcon /></button>
        </div>
        <div className="dialog-body">
          <p className="text-body-sm is-secondary">{t("deleteConfirmBody")}</p>
          <Form action={requestDeletion}>
            <TextArea name="reason" label={t("deleteReason")} help={t("deleteReasonHelp")} maxLength={1000} rule="reason" />
            <div className="dialog-foot" style={{ padding: 0 }}>
              <button type="button" className="btn btn--secondary" onClick={close}>{t("deleteKeep")}</button>
              <Submit kind="danger">{t("deleteButton")}</Submit>
            </div>
          </Form>
        </div>
      </dialog>
    </>
  );
}
