"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  ChevronDown,
  Contrast,
  Film,
  Globe,
  Hash,
  Image as ImageIcon,
  Keyboard,
  Monitor,
  Moon,
  Search,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Type,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { LOCALES, type SupportedLanguage } from "@/i18n/locales";
import type { BackgroundMode, ThemeChoice } from "@/lib/types";

export function DisplayMenu({
  showDataMode = false,
  compact = false,
}: {
  showDataMode?: boolean;
  compact?: boolean;
}) {
  const tDisp = useTranslations("display");
  const tCommon = useTranslations("common");
  const {
    preferences,
    backgroundMode,
    a11y,
    localDigits,
    setTheme,
    setBackgroundMode,
    setLanguage,
    setA11y,
    setDemoMode,
    setShortcutsOpen,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [langQuery, setLangQuery] = useState("");
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const currentLocaleMeta = useMemo(
    () => LOCALES.find((l) => l.code === preferences.language) || LOCALES[0],
    [preferences.language]
  );

  const filteredLocales = useMemo(() => {
    const q = langQuery.trim().toLowerCase();
    if (!q) return LOCALES;
    return LOCALES.filter(
      (loc) =>
        loc.nativeName.toLowerCase().includes(q) ||
        loc.englishName.toLowerCase().includes(q) ||
        loc.code.toLowerCase().includes(q)
    );
  }, [langQuery]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={tDisp("menuLabel")}
        className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium text-[var(--text-primary)] shadow-[var(--shadow-base)] hover:bg-[var(--bg-subtle)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
        {!compact && <span className="hidden sm:inline">{tDisp("menuLabel")}</span>}
        <span className="rounded-[4px] bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-semibold uppercase text-[var(--accent)]">
          {preferences.language}
        </span>
        <ChevronDown className="h-3 w-3 text-[var(--text-secondary)]" aria-hidden="true" />
      </button>

      {open && (
        <div
          role="dialog"
          aria-label={tDisp("menuLabel")}
          className="absolute end-0 mt-2 w-[310px] sm:w-[340px] max-h-[82vh] overflow-y-auto rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3.5 shadow-[var(--shadow-overlay)] z-50 text-xs space-y-3.5"
        >
          {/* Theme */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {tDisp("themeTitle")}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
              {(
                [
                  { id: "light", label: tDisp("themeLight"), Icon: Sun },
                  { id: "dark", label: tDisp("themeDark"), Icon: Moon },
                  { id: "system", label: tDisp("themeSystem"), Icon: Monitor },
                ] as { id: ThemeChoice; label: string; Icon: React.ElementType }[]
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTheme(id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 font-medium transition-colors ${
                    preferences.theme === id
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-base)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Background */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
              {tDisp("backgroundTitle")}
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
              {(
                [
                  { id: "video", label: tDisp("bgVideo"), Icon: Film },
                  { id: "still", label: tDisp("bgStill"), Icon: ImageIcon },
                  { id: "off", label: tDisp("bgOff"), Icon: Sparkles },
                ] as { id: BackgroundMode; label: string; Icon: React.ElementType }[]
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setBackgroundMode(id)}
                  className={`inline-flex items-center justify-center gap-1.5 rounded-[6px] py-1.5 font-medium transition-colors ${
                    backgroundMode === id
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-base)]"
                      : "text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Searchable Language Picker */}
          <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--text-secondary)]">
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                <span>{tDisp("languageTitle")}</span>
              </span>
              <span className="text-[11px] font-medium text-[var(--text-primary)]">
                {currentLocaleMeta.nativeName}
              </span>
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute start-2.5 top-2 h-3.5 w-3.5 text-[var(--text-secondary)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={langQuery}
                onChange={(e) => setLangQuery(e.target.value)}
                placeholder={tDisp("searchLanguages")}
                aria-label={tDisp("searchLanguages")}
                className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] py-1.5 pe-2.5 ps-8 text-xs text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>

            <div className="max-h-40 space-y-0.5 overflow-y-auto pe-0.5">
              {filteredLocales.map((loc) => {
                const selected = preferences.language === loc.code;
                return (
                  <button
                    key={loc.code}
                    type="button"
                    onClick={() => {
                      setLanguage(loc.code as SupportedLanguage);
                      setOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-[6px] px-2.5 py-1.5 text-start transition-colors ${
                      selected
                        ? "bg-[var(--accent-soft)] text-[var(--accent)] font-semibold"
                        : "text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                    }`}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span className="truncate">{loc.nativeName}</span>
                      {loc.englishName !== loc.nativeName && (
                        <span className="text-[10px] text-[var(--text-secondary)]">
                          {loc.englishName}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {loc.status === "draft" && (
                        <span className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[9px] font-medium text-[var(--text-secondary)]">
                          {tCommon("betaTag")}
                        </span>
                      )}
                      {selected && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Accessibility & Display */}
          <div className="space-y-2 border-t border-[var(--border)] pt-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {tDisp("accessibilityTitle")}
              </span>
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setShortcutsOpen(true);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
              >
                <Keyboard className="h-3 w-3" aria-hidden="true" />
                <span>{tDisp("keyboardShortcuts")}</span>
              </button>
            </div>

            <label className="flex cursor-pointer items-center justify-between py-0.5">
              <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                <Sparkles className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>{tDisp("reduceMotion")}</span>
              </span>
              <input
                type="checkbox"
                checked={a11y.reduceMotion}
                onChange={(e) => setA11y({ reduceMotion: e.target.checked })}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between py-0.5">
              <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                <Contrast className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>{tDisp("highContrast")}</span>
              </span>
              <input
                type="checkbox"
                checked={a11y.highContrast}
                onChange={(e) => setA11y({ highContrast: e.target.checked })}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between py-0.5">
              <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                <Type className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>{tDisp("largeText")}</span>
              </span>
              <input
                type="checkbox"
                checked={a11y.largeText}
                onChange={(e) => setA11y({ largeText: e.target.checked })}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between py-0.5">
              <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                <Hash className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>{tDisp("localDigits")}</span>
              </span>
              <input
                type="checkbox"
                checked={localDigits}
                onChange={(e) => setA11y({ localDigits: e.target.checked })}
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
            </label>
          </div>

          {/* Data Mode inside workspace */}
          {showDataMode && (
            <div className="space-y-1.5 border-t border-[var(--border)] pt-3">
              <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
                {tDisp("dataModeTitle")}
              </div>
              <div className="grid grid-cols-2 gap-1 rounded-[8px] border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                <button
                  type="button"
                  onClick={() => setDemoMode(false)}
                  className={`rounded-[6px] py-1.5 text-[11px] font-medium ${
                    !preferences.demo_mode_enabled
                      ? "bg-[var(--bg-surface)] text-[var(--accent)] shadow-[var(--shadow-base)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {tDisp("modeLive")}
                </button>
                <button
                  type="button"
                  onClick={() => setDemoMode(true)}
                  className={`rounded-[6px] py-1.5 text-[11px] font-medium ${
                    preferences.demo_mode_enabled
                      ? "bg-[var(--aqi-moderate-bg)] text-[var(--warning)] shadow-[var(--shadow-base)]"
                      : "text-[var(--text-secondary)]"
                  }`}
                >
                  {tDisp("modeDemo")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
