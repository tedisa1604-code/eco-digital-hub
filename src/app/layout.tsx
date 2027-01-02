import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "@fontsource/poppins/700.css";
import "@fontsource/noto-sans-ethiopic/400.css";
import "@fontsource/noto-sans-ethiopic/500.css";
import "@fontsource/noto-sans-ethiopic/600.css";
import "@fontsource/noto-sans-ethiopic/700.css";
import "@fontsource/noto-sans-arabic/400.css";
import "@fontsource/noto-sans-arabic/500.css";
import "@fontsource/noto-sans-arabic/600.css";
import "@fontsource/noto-sans-arabic/700.css";
import "./globals.css";
import { getLocale, getMessages, getT } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";
import { Suspense } from "react";
import { NavLoader } from "@/components/nav-loader";
import { CookieConsent } from "@/components/cookie-consent";
import { CONSENT_COOKIE, isConsent } from "@/lib/consent";
import { PwaSetup } from "@/components/app/pwa";
import { LOCALES, RTL_LOCALES } from "@/i18n/config";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT();
  const h = await headers();
  const path = h.get("x-pathname") ?? "/";
  const base = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000";
  // Each language version is its own page for search engines: English at the plain address, others at ?lang=xx.
  const lang = h.get("x-lang-override");
  const canonical = lang && lang !== "en" ? `${path}?lang=${lang}` : path;
  return {
    metadataBase: new URL(base),
    title: { default: t("seo.homeTitle"), template: `%s · ${t("brand.name")}` },
    description: t("seo.homeDesc"),
    alternates: { canonical }, // hreflang links are rendered in <head> below (Next drops their ?lang= query)
    openGraph: { title: t("seo.homeTitle"), description: t("seo.homeDesc"), siteName: t("brand.name"), type: "website", url: canonical },
    twitter: { card: "summary_large_image", title: t("seo.homeTitle"), description: t("seo.homeDesc") },
    ...(process.env.GOOGLE_SITE_VERIFICATION || process.env.BING_SITE_VERIFICATION ? { verification: {
      ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
      ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}) } } : {}),
    applicationName: "Eco Digital Hub",
    // "default" keeps the iPhone clock and battery above the page; "black-translucent" would draw them over our white header.
    appleWebApp: { capable: true, title: "Eco Hub", statusBarStyle: "default" },
    icons: { apple: "/icons/apple-touch-icon.png" },
  };
}
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#087C69" };

async function loaderLabels(): Promise<[string, string, string]> {
  const t = await getT();
  return [t("common.loading"), t("common.loadingSlow"), t("common.loadingWaking")];
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [locale, messages, h, jar] = await Promise.all([getLocale(), getMessages(), headers(), cookies()]);
  const base = process.env.APP_URL || process.env.RENDER_EXTERNAL_URL || "http://localhost:3000";
  const url = `${base.replace(/\/$/, "")}${h.get("x-pathname") ?? "/"}`;
  return (
    <html lang={locale} dir={RTL_LOCALES.includes(locale) ? "rtl" : "ltr"}>
      <head>
        {LOCALES.map((l) => <link key={l} rel="alternate" hrefLang={l} href={l === "en" ? url : `${url}?lang=${l}`} />)}
        <link rel="alternate" hrefLang="x-default" href={url} />
      </head>
      <body className="min-h-screen"><I18nProvider locale={locale} messages={messages}>{children}<PwaSetup /><CookieConsent chosen={isConsent(jar.get(CONSENT_COOKIE)?.value)} /></I18nProvider>
        <Suspense fallback={null}><NavLoader labels={await loaderLabels()} /></Suspense></body>
    </html>
  );
}
