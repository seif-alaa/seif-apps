// Rebuilds everything that must hold the brand name or tokens as plain files:
// login emails, app icons. Run after editing brand/brand.json or the "emails" messages.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { root } from "./lib.mjs";

const read = (p) => readFileSync(join(root, p), "utf8");
const brand = JSON.parse(read("brand/brand.json"));
const css = read("brand/tokens.css");
const token = (name) => css.match(new RegExp(`--${name}: ([^;]+);`))[1]; // email needs plain values
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const text = Object.fromEntries(["en", "ar"].map((l) => [l,
  JSON.parse(read(`messages/${l}.json`).replaceAll("[brand]", l === "ar" ? brand.nameAr : brand.name)).emails]));

// Only the locale and the portal are read from user data, and only compared, never printed.
const either = (ar, en) => `{{ if eq .Data.locale "ar" }}${ar}{{ else }}${en}{{ end }}`;

function body(kind, locale, path) {
  const t = text[locale];
  const font = "Archivo, 'IBM Plex Sans Arabic', Arial, sans-serif";
  return `<div lang="${locale}" dir="${locale === "ar" ? "rtl" : "ltr"}" style="max-width:480px;margin:0 auto;padding:${token("space-6")};font-family:${font};color:${token("text")};text-align:${locale === "ar" ? "right" : "left"}">
<p style="margin:0 0 ${token("space-6")};font-size:20px;font-weight:700">${esc(locale === "ar" ? brand.nameAr : brand.name)}</p>
<p style="margin:0 0 ${token("space-6")};font-size:16px;line-height:26px">${esc(t[`${kind}Body`])}</p>
<p style="margin:0 0 ${token("space-6")}"><a href="{{ .SiteURL }}/${locale}${path}" style="display:inline-block;padding:12px 20px;border-radius:${token("radius-md")};background:${token("accent")};color:${token("on-accent")};font-weight:600;text-decoration:none">${esc(t[`${kind}Button`])}</a></p>
<p style="margin:0;font-size:14px;line-height:22px;color:${token("text-muted")}">${esc(t[`${kind}Note`])}</p>
</div>`;
}
const links = {
  confirmation: "/auth/confirm?type=email&amp;token_hash={{ .TokenHash }}{{ if eq .Data.portal \"supplier\" }}&amp;portal=supplier{{ end }}",
  recovery: "/auth/confirm?type=recovery&amp;token_hash={{ .TokenHash }}",
};
mkdirSync(join(root, "supabase/templates"), { recursive: true });
let config = read("supabase/config.jsonc");
for (const kind of Object.keys(links)) {
  writeFileSync(join(root, `supabase/templates/${kind}.html`), either(body(kind, "ar", links[kind]), body(kind, "en", links[kind])) + "\n");
  const subject = JSON.stringify(either(text.ar[`${kind}Subject`], text.en[`${kind}Subject`]));
  config = config.replace(new RegExp(`("${kind}": \\{\\s*"subject": )"(?:[^"\\\\]|\\\\.)*"`), (_, head) => head + subject);
}
writeFileSync(join(root, "supabase/config.jsonc"), config);
// Emails the app sends itself (src/lib/channels.ts).
writeFileSync(join(root, "src/lib/email-theme.json"), JSON.stringify({ text: token("text"), muted: token("text-muted"), accent: token("accent"), onAccent: token("on-accent"), radius: token("radius-md") }, null, 2) + "\n");

const icons = join(root, "public/icons");
mkdirSync(icons, { recursive: true });
for (const size of [180, 192, 512]) {
  await sharp(join(root, "brand/logos/app-icon.svg")).resize(size, size).png().toFile(join(icons, `app-icon-${size}.png`));
}
writeFileSync(join(icons, "favicon.svg"), read("brand/logos/favicon.svg"));
console.log("Brand files rebuilt.");
