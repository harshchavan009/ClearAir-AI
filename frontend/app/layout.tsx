import type { Metadata } from "next";
import { headers } from "next/headers";
import {
  Geist,
  Geist_Mono,
  Noto_Naskh_Arabic,
  Noto_Sans_Bengali,
  Noto_Sans_Devanagari,
  Noto_Sans_Gujarati,
  Noto_Sans_Gurmukhi,
  Noto_Sans_Kannada,
  Noto_Sans_Malayalam,
  Noto_Sans_Tamil,
  Noto_Sans_Telugu,
} from "next/font/google";
import { NextIntlClientProvider } from "next-intl";
import { getMessages } from "next-intl/server";
import "./globals.css";
import { AppProvider } from "@/components/providers";
import { getLocaleMeta, isSupportedLocale, LOCALES, type SupportedLanguage } from "@/i18n/locales";
import { resolveServerLocale } from "@/i18n/request";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
  display: "swap",
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  display: "swap",
});

const notoDevanagari = Noto_Sans_Devanagari({
  variable: "--font-indic",
  subsets: ["devanagari"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoGujarati = Noto_Sans_Gujarati({
  variable: "--font-indic",
  subsets: ["gujarati"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoBengali = Noto_Sans_Bengali({
  variable: "--font-indic",
  subsets: ["bengali"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoTamil = Noto_Sans_Tamil({
  variable: "--font-indic",
  subsets: ["tamil"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoTelugu = Noto_Sans_Telugu({
  variable: "--font-indic",
  subsets: ["telugu"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoKannada = Noto_Sans_Kannada({
  variable: "--font-indic",
  subsets: ["kannada"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoMalayalam = Noto_Sans_Malayalam({
  variable: "--font-indic",
  subsets: ["malayalam"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoGurmukhi = Noto_Sans_Gurmukhi({
  variable: "--font-indic",
  subsets: ["gurmukhi"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

const notoArabic = Noto_Naskh_Arabic({
  variable: "--font-indic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});

function scriptFontClass(script: string): string {
  switch (script) {
    case "devanagari":
      return notoDevanagari.variable;
    case "gujarati":
      return notoGujarati.variable;
    case "bengali":
      return notoBengali.variable;
    case "tamil":
      return notoTamil.variable;
    case "telugu":
      return notoTelugu.variable;
    case "kannada":
      return notoKannada.variable;
    case "malayalam":
      return notoMalayalam.variable;
    case "gurmukhi":
      return notoGurmukhi.variable;
    case "arabic":
      return notoArabic.variable;
    default:
      return "";
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const hdrs = await headers();
  const cleanPath = hdrs.get("x-clearair-pathname") || "/";
  const suffix = cleanPath === "/" ? "" : cleanPath;

  const languages: Record<string, string> = {};
  for (const loc of LOCALES) {
    languages[loc.code] = `/${loc.code}${suffix}`;
  }
  languages["x-default"] = suffix || "/";

  return {
    title: "ClearAir AI | Personal Clean-Air Assistant",
    description:
      "Real-time air quality intelligence, personalized daily clean-air routines, indoor HEPA guidance, and commute exposure planning.",
    manifest: "/manifest.webmanifest",
    alternates: {
      languages,
    },
    icons: {
      icon: [
        { url: "/favicon.ico" },
        { url: "/icon.svg", type: "image/svg+xml" },
      ],
      apple: "/apple-touch-icon.png",
    },
    openGraph: {
      title: "ClearAir AI | Personal Clean-Air Assistant",
      description:
        "Understand your air, optimize indoor rooms with True HEPA math, and schedule healthier outdoor routines.",
      type: "website",
      images: ["/opengraph-image"],
    },
  };
}

export const dynamic = "force-dynamic";

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const locale = await resolveServerLocale();
  const hdrs = await headers();
  const rawSuggested = hdrs.get("x-clearair-suggested-locale");
  const suggestedLocale: SupportedLanguage | null = isSupportedLocale(rawSuggested)
    ? rawSuggested
    : null;
  const meta = getLocaleMeta(locale);
  const messages = await getMessages();
  const indicClass = scriptFontClass(meta.script);
  const dataScript = meta.script === "latin" ? "latin" : "indic";

  return (
    <html
      lang={locale === "xx" ? "en-XA" : locale}
      dir={meta.dir}
      data-script={dataScript}
      className={`${geistSans.variable} ${geistMono.variable} ${indicClass} h-full antialiased`}
    >
      <body className="atmosphere-backdrop min-h-full flex flex-col bg-[var(--bg-page)] text-[var(--text-primary)]">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AppProvider initialLocale={locale} suggestedLocale={suggestedLocale}>
            {children}
          </AppProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
