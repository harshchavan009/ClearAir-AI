import enMessages from "@/messages/en.json";
import hiMessages from "@/messages/hi.json";
import guMessages from "@/messages/gu.json";
import mrMessages from "@/messages/mr.json";
import bnMessages from "@/messages/bn.json";
import taMessages from "@/messages/ta.json";
import teMessages from "@/messages/te.json";
import knMessages from "@/messages/kn.json";
import mlMessages from "@/messages/ml.json";
import paMessages from "@/messages/pa.json";
import urMessages from "@/messages/ur.json";
import xxMessages from "@/messages/xx.json";
import { LOCALES, isSupportedLocale, getLocaleMeta, type SupportedLanguage } from "@/i18n/locales";

export type { SupportedLanguage };
export { LOCALES, isSupportedLocale, getLocaleMeta };

export type MessageCatalog = typeof enMessages;

export const MESSAGE_CATALOGS: Record<SupportedLanguage, MessageCatalog> = {
  en: enMessages,
  hi: hiMessages,
  gu: guMessages,
  mr: mrMessages,
  bn: bnMessages,
  ta: taMessages,
  te: teMessages,
  kn: knMessages,
  ml: mlMessages,
  pa: paMessages,
  ur: urMessages,
  xx: xxMessages,
};

function lookupNested(obj: unknown, keyPath: string): string | null {
  const parts = keyPath.split(".");
  let cur: unknown = obj;
  for (const part of parts) {
    if (!cur || typeof cur !== "object" || !(part in cur)) return null;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === "string" ? cur : null;
}

export function t(lang: SupportedLanguage | string | undefined, key: string): string {
  const safeLang: SupportedLanguage = isSupportedLocale(lang) ? lang : "en";
  return (
    lookupNested(MESSAGE_CATALOGS[safeLang], key) ??
    lookupNested(MESSAGE_CATALOGS.en, key) ??
    key
  );
}
