"use client";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useFormStatus } from "react-dom";
import { usePathname } from "@/i18n/navigation";
import { toggleSaved } from "@/lib/product-actions";
import { HeartIcon } from "./icons";

type Props = { kind: "product" | "supplier"; id: string; saved: boolean; name: string; wide?: "primary" | "secondary" };
/** A heart on a card, or a full button on a page. */
export function SaveButton(props: Props) {
  const query = useSearchParams().toString(), path = usePathname();
  return (
    <form action={toggleSaved}>
      <input type="hidden" name="id" value={props.id} /><input type="hidden" name="kind" value={props.kind} /><input type="hidden" name="saved" value={String(props.saved)} />
      <input type="hidden" name="next" value={query ? `${path}?${query}` : path} />
      <Inner {...props} />
    </form>
  );
}
function Inner({ kind, saved, name, wide }: Props) {
  const t = useTranslations("catalog"), { pending } = useFormStatus();
  // Shows the new state at once. The page confirms it.
  const on = pending ? !saved : saved;
  if (!wide) return <button className="icon-btn save" aria-pressed={on} aria-label={t("saveItem", { name })}><HeartIcon /></button>;
  return <button className={`btn btn--${wide} btn--block`} aria-pressed={on}><HeartIcon /><span>{on ? t("savedButton") : kind === "product" ? t("saveProduct") : t("saveSupplier")}</span></button>;
}
