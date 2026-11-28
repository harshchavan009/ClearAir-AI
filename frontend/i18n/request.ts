import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { isSupportedLocale, type SupportedLanguage } from "./locales";

export async function resolveServerLocale(): Promise<SupportedLanguage> {
  const hdrs = await headers();
  const fromHeader = hdrs.get("x-clearair-locale");
  if (isSupportedLocale(fromHeader)) {
    return fromHeader;
  }
  const cookieStore = await cookies();
  const fromCookie = cookieStore.get("NEXT_LOCALE")?.value;
  if (isSupportedLocale(fromCookie)) {
    return fromCookie;
  }
  return "en";
}

export default getRequestConfig(async () => {
  const locale = await resolveServerLocale();
  const messages = (await import(`../messages/${locale}.json`)).default;
  return {
    locale,
    messages,
  };
});
