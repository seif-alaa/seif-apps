import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { createTranslator } from "next-intl";
import ar from "../../messages/ar.json";
import en from "../../messages/en.json";
import { brandName } from "./brand";
import theme from "./email-theme.json";
import { siteUrl } from "./env";
import { type Notice, noticePath, noticeText } from "./notices";

export type Outgoing = { address: string; locale: "en" | "ar"; notification: Notice };
/** One way of reaching people outside the app. WhatsApp or SMS: add one here with the same name as its row in notification_channels. */
type Channel = { ready: () => boolean; send: (message: Outgoing) => Promise<void> };

const texts = { en: JSON.stringify(en), ar: JSON.stringify(ar) };
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** The same design as the login emails in scripts/build-brand.mjs. */
export function emailOf({ locale, notification }: Outgoing) {
  const t = createTranslator({ locale, messages: JSON.parse(texts[locale].replaceAll("[brand]", brandName(locale))) as typeof en, namespace: "notices" });
  const { title, detail } = noticeText(notification, t as never), link = `${siteUrl()}/${locale}${noticePath(notification)}`, account = `${siteUrl()}/${locale}/account#notifications`;
  const start = locale === "ar" ? "right" : "left", why = t("emailWhy");
  const html = `<div lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}" style="max-width:480px;margin:0 auto;padding:24px;font-family:Archivo,'IBM Plex Sans Arabic',Arial,sans-serif;color:${theme.text};text-align:${start}">
<p style="margin:0 0 24px;font-size:20px;font-weight:700">${esc(brandName(locale))}</p>
<p style="margin:0 0 8px;font-size:16px;line-height:26px;font-weight:600">${esc(title)}</p>
${detail ? `<p style="margin:0 0 24px;font-size:16px;line-height:26px">${esc(detail)}</p>` : ""}
<p style="margin:0 0 24px"><a href="${esc(link)}" style="display:inline-block;padding:12px 20px;border-radius:${theme.radius};background:${theme.accent};color:${theme.onAccent};font-weight:600;text-decoration:none">${esc(t("open"))}</a></p>
<p style="margin:0;font-size:14px;line-height:22px;color:${theme.muted}">${esc(why)} <a href="${esc(account)}" style="color:${theme.muted}">${esc(t("emailSettings"))}</a></p>
</div>`;
  return { subject: title.replace(/[\r\n]+/g, " ").slice(0, 200), html, text: [title, detail, link, "", why, account].filter((x, i) => x || i === 3).join("\n") };
}

let mailer: Transporter | undefined;
const email: Channel = {
  ready: () => !!process.env.SMTP_URL && !!process.env.EMAIL_FROM,
  async send(message) {
    mailer ??= nodemailer.createTransport(process.env.SMTP_URL, { connectionTimeout: 10_000, socketTimeout: 20_000 } as object);
    // An address on its own, never a list, whatever is stored.
    await mailer.sendMail({ from: { name: brandName(message.locale), address: process.env.EMAIL_FROM! }, to: { name: "", address: message.address }, ...emailOf(message) });
  },
};
export const channels: Record<string, Channel> = { email };
