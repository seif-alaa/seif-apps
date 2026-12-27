"use client";
import { useTranslations } from "next-intl";
import type { RefObject } from "react";
import { report } from "@/lib/message-actions";
import { SelectField, TextArea } from "./form";
import { FormDialog } from "./form-dialog";

export function ReportForm({ ref, id, name }: { ref: RefObject<HTMLDialogElement | null>; id: string; name: string }) {
  const t = useTranslations("messages"), c = useTranslations("common");
  return (
    <FormDialog ref={ref} action={report} hidden={{ id }} title={t("reportTitle", { name })} body={t("reportBody")} keep={c("cancel")} confirm={t("reportSend")} kind="primary">
      <SelectField name="reason" label={t("reason")} initial="" placeholder={c("choose")} options={(["spam", "abuse", "fraud", "other"] as const).map((v) => ({ value: v, label: t(`reason_${v}`) }))} />
      <TextArea name="details" label={t("details")} help={c("optional")} maxLength={2000} />
    </FormDialog>
  );
}
