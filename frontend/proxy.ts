import { NextResponse, type NextRequest } from "next/server";
import { ALL_LOCALE_CODES, isSupportedLocale, LOCALES, type SupportedLanguage } from "./i18n/locales";

const USER_LOCALES = new Set(LOCALES.map((l) => l.code));

function detectAcceptLanguage(header: string | null): SupportedLanguage | null {
  if (!header) return null;
  const tags = header
    .split(",")
    .map((part) => part.split(";")[0]?.trim().toLowerCase())
    .filter(Boolean);
  for (const tag of tags) {
    const base = tag.split("-")[0];
    if (base && USER_LOCALES.has(base as SupportedLanguage)) {
      return base as SupportedLanguage;
    }
  }
  return null;
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.startsWith("/_vercel") ||
    pathname.startsWith("/icons") ||
    pathname.startsWith("/media") ||
    pathname.startsWith("/brand") ||
    pathname === "/sw.js" ||
    pathname === "/manifest.webmanifest" ||
    pathname === "/favicon.ico" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/opengraph-image" ||
    /\.[a-zA-Z0-9]+$/.test(pathname)
  ) {
    return NextResponse.next();
  }

  const segments = pathname.split("/").filter(Boolean);
  const maybeLocale = segments[0];
  const hasPrefix = Boolean(maybeLocale && isSupportedLocale(maybeLocale));
  const cookieLocale = request.cookies.get("NEXT_LOCALE")?.value;
  const activeLocale: SupportedLanguage = hasPrefix
    ? (maybeLocale as SupportedLanguage)
    : isSupportedLocale(cookieLocale)
      ? cookieLocale
      : "en";

  const cleanPathname = hasPrefix
    ? "/" + segments.slice(1).join("/")
    : pathname || "/";
  const normalizedClean = cleanPathname === "" ? "/" : cleanPathname;

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-clearair-locale", activeLocale);
  requestHeaders.set("X-NEXT-INTL-LOCALE", activeLocale);
  requestHeaders.set("x-clearair-pathname", normalizedClean);
  requestHeaders.set("x-clearair-prefixed", hasPrefix ? "1" : "0");

  const dismissedSuggestion = request.cookies.get("clearair_locale_dismissed")?.value === "1";
  const acceptPreferred = detectAcceptLanguage(request.headers.get("accept-language"));
  if (
    !hasPrefix &&
    !cookieLocale &&
    !dismissedSuggestion &&
    acceptPreferred &&
    acceptPreferred !== activeLocale
  ) {
    requestHeaders.set("x-clearair-suggested-locale", acceptPreferred);
  }

  if (hasPrefix) {
    // Match incoming Host header so Next.js treats rewrite as same-origin internal rewrite
    const host = request.headers.get("host") || request.nextUrl.host;
    const proto = request.headers.get("x-forwarded-proto") || request.nextUrl.protocol.replace(":", "") || "http";
    const rewriteUrl = new URL(`${normalizedClean}${search}`, `${proto}://${host}`);
    const res = NextResponse.rewrite(rewriteUrl, {
      request: { headers: requestHeaders },
    });
    if (cookieLocale !== activeLocale) {
      res.cookies.set("NEXT_LOCALE", activeLocale, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        sameSite: "lax",
      });
    }
    return res;
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};

export { ALL_LOCALE_CODES };
