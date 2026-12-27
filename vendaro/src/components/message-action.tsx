import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import type { ProductCardData, SupplierCardData } from "@/lib/catalog";
import { conversationWith } from "@/lib/conversations";
import { getSession } from "@/lib/session";
import { MessageIcon } from "./icons";
import { MessageButton } from "./message-form";
import { SaveButton } from "./save-button";

/** The main button of a supplier or product page, with Save next to it. Below 1024px both sit in the designed bar at the bottom. */
export async function MessageAction({ s, p, saved }: { s: SupplierCardData; p?: ProductCardData; saved: boolean }) {
  const session = await getSession().catch(() => null), own = session?.membership?.supplier_id === s.id;
  const [t, conversation] = await Promise.all([getTranslations("messages"), session && !own ? conversationWith(s.id) : null]);
  return (
    <div className="act">
      {own ? <Link className="btn btn--primary btn--block" href={p ? `/supplier/products/${p.id}` : "/supplier"}>{t("yourPage")}</Link>
        : conversation ? <Link className="btn btn--primary btn--block" href={`/messages/${conversation}${p ? `?product=${p.id}` : ""}`}><MessageIcon />{t("messageAgain")}</Link>
        : <MessageButton supplier={s.id} name={s.name ?? ""} replyMinutes={s.replyMinutes} signedIn={!!session} product={p && { id: p.id, name: p.name, moq: p.moq, unit: p.unit, photo: p.photo }} />}
      <SaveButton kind={p ? "product" : "supplier"} id={p?.id ?? s.id} saved={saved} name={p?.name ?? s.name ?? ""} wide="secondary" />
    </div>
  );
}
