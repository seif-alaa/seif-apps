import { useTranslations } from "next-intl";
import { requestDeletion } from "@/lib/actions";
import { TextArea } from "./form";
import { FormDialog } from "./form-dialog";

export function DeleteAccount() {
  const t = useTranslations("account");
  return (
    <FormDialog action={requestDeletion} open={t("deleteButton")} title={t("deleteConfirmTitle")} body={t("deleteConfirmBody")} keep={t("deleteKeep")} confirm={t("deleteButton")}>
      <TextArea name="reason" label={t("deleteReason")} help={t("deleteReasonHelp")} maxLength={1000} rule="reason" />
    </FormDialog>
  );
}
