import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import "@brand/tokens.css";
import "@brand/components/bundle.css";
import "../app.css";
import { direction, routing } from "@/i18n/routing";
import { brandName } from "@/lib/brand";
import { siteUrl } from "@/lib/env";

export const viewport: Viewport = { width: "device-width", initialScale: 1, colorScheme: "light" };

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: t("title"), template: t("template") },
    description: t("description"),
    applicationName: brandName(locale),
    icons: { icon: "/icons/favicon.svg", apple: "/icons/app-icon-180.png" },
    openGraph: { siteName: brandName(locale), locale, type: "website" },
  };
}

export default async function RootLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  const t = await getTranslations({ locale, namespace: "common" });
  const { common, errors, validation, auth, files, interview, catalog, filters, messages, sendErrors } = await getMessages();
  return (
    <html lang={locale} dir={direction(locale)}>
      <body>
        <a className="skip link" href="#main">{t("skip")}</a>
        <NextIntlClientProvider messages={{ common, errors, validation, auth, files, interview, catalog, filters, messages, sendErrors }}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
