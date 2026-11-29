import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { getLocaleMeta } from "@/i18n/locales";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRelativeMinutes(
  isoTimestamp: string | null | undefined,
  locale = "en"
): string {
  if (!isoTimestamp) return "--";
  const ts = new Date(isoTimestamp).getTime();
  if (Number.isNaN(ts)) return "--";
  const diffMins = Math.round((ts - Date.now()) / 60000);
  const meta = getLocaleMeta(locale);
  const bcp = meta.bcp47.split("-")[0] + "-u-nu-latn";
  try {
    const rtf = new Intl.RelativeTimeFormat(bcp, { numeric: "auto", style: "short" });
    if (Math.abs(diffMins) < 60) {
      return rtf.format(diffMins, "minute");
    }
    const diffHrs = Math.round(diffMins / 60);
    if (Math.abs(diffHrs) < 24) {
      return rtf.format(diffHrs, "hour");
    }
    const diffDays = Math.round(diffHrs / 24);
    return rtf.format(diffDays, "day");
  } catch {
    const mins = Math.max(0, Math.round((Date.now() - ts) / 60000));
    return `${mins}m ago`;
  }
}

export function formatLocalTime(
  isoTimestamp: string | null | undefined,
  locale = "en",
  localDigits = false
): string {
  if (!isoTimestamp) return "--";
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return "--";
  const meta = getLocaleMeta(locale);
  const intlLoc = localDigits ? meta.bcp47 : `${meta.bcp47}-u-nu-latn`;
  try {
    return new Intl.DateTimeFormat(intlLoc, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleString();
  }
}

export function formatShortHour(
  isoTimestamp: string | null | undefined,
  locale = "en",
  localDigits = false
): string {
  if (!isoTimestamp) return "--";
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return "--";
  const meta = getLocaleMeta(locale);
  const intlLoc = localDigits ? meta.bcp47 : `${meta.bcp47}-u-nu-latn`;
  try {
    return new Intl.DateTimeFormat(intlLoc, {
      hour: "numeric",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toLocaleTimeString();
  }
}

export function formatCompactWindowTime(
  isoTimestamp: string | null | undefined,
  locale = "en",
  localDigits = false,
  todayWord = "Today",
  tomorrowWord = "Tomorrow"
): string {
  if (!isoTimestamp) return "--";
  const d = new Date(isoTimestamp);
  if (Number.isNaN(d.getTime())) return "--";
  const timePart = formatShortHour(isoTimestamp, locale, localDigits);
  const now = new Date();
  const isToday = d.toDateString() === now.toDateString();
  const tom = new Date(now.getTime() + 86400000);
  const isTomorrow = d.toDateString() === tom.toDateString();
  if (isToday) return `${todayWord} ${timePart}`;
  if (isTomorrow) return `${tomorrowWord} ${timePart}`;
  return formatLocalTime(isoTimestamp, locale, localDigits);
}
