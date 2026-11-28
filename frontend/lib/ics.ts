"use client";

export interface CalendarWindowInput {
  id: string;
  title: string;
  locationLabel: string;
  startIso: string;
  endIso?: string;
  description: string;
}

function formatIcsUtc(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  }
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function escapeIcsText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

export function buildIcsContent(win: CalendarWindowInput): string {
  const start = new Date(win.startIso);
  const end = win.endIso ? new Date(win.endIso) : new Date(start.getTime() + 60 * 60 * 1000);
  const uid = `${win.id.replace(/[^a-zA-Z0-9_-]/g, "")}@clearair.app`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ClearAir AI//Clean Air Window Planner//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${formatIcsUtc(new Date().toISOString())}`,
    `DTSTART:${formatIcsUtc(start.toISOString())}`,
    `DTEND:${formatIcsUtc(end.toISOString())}`,
    `SUMMARY:${escapeIcsText(win.title)}`,
    `LOCATION:${escapeIcsText(win.locationLabel)}`,
    `DESCRIPTION:${escapeIcsText(win.description)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.join("\r\n") + "\r\n";
}

export function downloadIcsEvent(win: CalendarWindowInput): void {
  const ics = buildIcsContent(win);
  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `clearair-window-${win.id.slice(0, 16)}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
