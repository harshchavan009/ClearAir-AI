"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Download, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { Badge, Button, Card, Input, Select } from "@/components/ui/primitives";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { LOCALES, type SupportedLanguage } from "@/i18n/locales";
import type {
  AqiStandard,
  BackgroundMode,
  HouseholdInfo,
  PaletteChoice,
  PreferenceInfo,
  SavedLocationItem,
  ThemeChoice,
  UserInfo,
} from "@/lib/types";

function BackgroundAndA11ySettings() {
  const { backgroundMode, setBackgroundMode, a11y, localDigits, setA11y } = useApp();
  const tDisp = useTranslations("display");

  return (
    <div className="space-y-3 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)]/50 p-3">
      <div>
        <div className="font-medium mb-1.5">{tDisp("backgroundTitle")}</div>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "video", label: tDisp("bgVideo") },
              { id: "still", label: tDisp("bgStill") },
              { id: "off", label: tDisp("bgOff") },
            ] as { id: BackgroundMode; label: string }[]
          ).map((mode) => (
            <button
              key={mode.id}
              type="button"
              onClick={() => setBackgroundMode(mode.id)}
              className={`rounded-[6px] border px-3 py-1 text-xs font-medium ${
                backgroundMode === mode.id
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {mode.label}
            </button>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap gap-4 pt-1">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={a11y.reduceMotion}
            onChange={(e) => setA11y({ reduceMotion: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>{tDisp("reduceMotion")}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={a11y.highContrast}
            onChange={(e) => setA11y({ highContrast: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>{tDisp("highContrast")}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={a11y.largeText}
            onChange={(e) => setA11y({ largeText: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>{tDisp("largeText")}</span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={localDigits}
            onChange={(e) => setA11y({ localDigits: e.target.checked })}
            className="accent-[var(--accent)]"
          />
          <span>{tDisp("localDigits")}</span>
        </label>
      </div>
    </div>
  );
}

function SettingsForm({
  user,
  household,
  preferences,
  savedLocations,
  refreshProfile,
  logout,
}: {
  user: UserInfo | null;
  household: HouseholdInfo | null;
  preferences: PreferenceInfo;
  savedLocations: SavedLocationItem[];
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}) {
  const router = useRouter();
  const { palette, setPalette, setLanguage: applyAppLanguage } = useApp();
  const tSet = useTranslations("settings");
  const tDisp = useTranslations("display");
  const tCommon = useTranslations("common");
  const tAq = useTranslations("airQuality");
  const tExp = useTranslations("exposure");

  const [fullName, setFullName] = useState(user?.full_name || "");
  const [householdSize, setHouseholdSize] = useState(household?.household_size || 1);
  const [hasChildren, setHasChildren] = useState(household?.has_children || false);
  const [hasOlderAdults, setHasOlderAdults] = useState(household?.has_older_adults || false);
  const [sensitivity, setSensitivity] = useState(household?.sensitivity_level || "standard");
  const [workSchedule, setWorkSchedule] = useState(household?.work_schedule || "standard_day");
  const [schoolSchedule, setSchoolSchedule] = useState(household?.school_schedule || "none");
  const [filtrationAvailable, setFiltrationAvailable] = useState(household?.filtration_available || false);
  const [budgetTier, setBudgetTier] = useState(household?.budget_tier || "affordable");
  const [aiMemoryConsent, setAiMemoryConsent] = useState(household?.ai_memory_consent || false);

  const [theme, setTheme] = useState<ThemeChoice>(preferences.theme);
  const [language, setLanguage] = useState<SupportedLanguage>(preferences.language);
  const [aqiStandard, setAqiStandard] = useState<AqiStandard>(preferences.aqi_standard);
  const [demoMode, setDemoMode] = useState(preferences.demo_mode_enabled);
  const [retentionDays, setRetentionDays] = useState(preferences.data_retention_days);

  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      await apiFetch("/api/profile", {
        method: "PUT",
        body: JSON.stringify({
          full_name: fullName,
          household: {
            household_size: Number(householdSize),
            has_children: hasChildren,
            has_older_adults: hasOlderAdults,
            sensitivity_level: sensitivity,
            work_schedule: workSchedule,
            school_schedule: schoolSchedule,
            filtration_available: filtrationAvailable,
            budget_tier: budgetTier,
            ai_memory_consent: aiMemoryConsent,
            onboarding_completed: true,
          },
          preferences: {
            theme,
            language: language === "xx" ? "en" : language,
            aqi_standard: aqiStandard,
            demo_mode_enabled: demoMode,
            data_retention_days: Number(retentionDays),
          },
        }),
      });
      if (typeof document !== "undefined") {
        document.cookie = `NEXT_LOCALE=${encodeURIComponent(language)}; path=/; max-age=31536000; SameSite=Lax`;
        window.localStorage.setItem("clearair_lang", language);
        window.localStorage.setItem("clearair_theme", theme);
        window.localStorage.setItem("clearair_demo_mode", String(demoMode));
      }
      await refreshProfile();
      if (language !== preferences.language) {
        await applyAppLanguage(language);
      } else {
        router.refresh();
      }
      setStatusMsg(tSet("savedToast"));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAccount = async () => {
    await apiFetch("/api/auth/account", { method: "DELETE" });
    setStoredToken(null);
    await logout();
    router.push("/");
  };

  return (
    <div className="space-y-6">
      <div>
        <div className="type-kicker text-[var(--accent)]">{tSet("title")}</div>
        <h1 className="mt-0.5 text-2xl font-semibold tracking-tight">{tSet("title")}</h1>
        <p className="text-sm text-[var(--text-secondary)]">{tSet("subtitle")}</p>
      </div>

      {statusMsg && (
        <div className="rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/50 p-3 text-xs text-[var(--accent)]">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        <Card elevation="raised" className="lg:col-span-3 p-4 space-y-4 lg:sticky lg:top-20 text-xs">
          <div className="space-y-1">
            <div className="type-kicker text-[var(--accent)]">{tSet("sectionsTitle")}</div>
            <ul className="space-y-1.5 pt-1 font-medium text-[var(--text-primary)]">
              <li><a href="#settings-display" className="hover:text-[var(--accent)]">{tSet("displayStdSection")}</a></li>
              <li><a href="#settings-household" className="hover:text-[var(--accent)]">{tSet("householdSection")}</a></li>
              <li><a href="#settings-locations" className="hover:text-[var(--accent)]">{tSet("locationsSection")}</a></li>
              <li><a href="#settings-privacy" className="hover:text-[var(--accent)]">{tSet("privacySection")}</a></li>
            </ul>
          </div>
          <div className="border-t border-[var(--border)] pt-3 space-y-1 text-[var(--text-secondary)]">
            <div className="font-semibold text-[var(--text-primary)] truncate">{user?.full_name || "Household"}</div>
            <div className="truncate">{user?.email}</div>
          </div>
        </Card>

        <div className="lg:col-span-9 space-y-6">
          <form onSubmit={handleSave} className="space-y-6">
            <Card id="settings-display" elevation="raised" className="p-5 space-y-4 text-xs">
              <h2 className="text-sm font-semibold">{tSet("displayStdSection")}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium mb-1">{tSet("fullNameLabel")}</label>
                  <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("primaryStandardLabel")}</label>
                  <Select value={aqiStandard} onChange={(e) => setAqiStandard(e.target.value as AqiStandard)}>
                    <option value="cpcb_india">{tAq("cpcbStd")}</option>
                    <option value="us_epa">{tAq("epaStd")}</option>
                  </Select>
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("appearanceLabel")}</label>
                  <Select value={theme} onChange={(e) => setTheme(e.target.value as ThemeChoice)}>
                    <option value="light">{tDisp("themeLight")}</option>
                    <option value="dark">{tDisp("themeDark")}</option>
                    <option value="system">{tDisp("themeSystem")}</option>
                  </Select>
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("languageLabel")}</label>
                  <Select value={language} onChange={(e) => setLanguage(e.target.value as SupportedLanguage)}>
                    {LOCALES.map((loc) => (
                      <option key={loc.code} value={loc.code}>
                        {loc.nativeName === loc.englishName ? loc.nativeName : `${loc.nativeName} · ${loc.englishName}`}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("paletteLabel")}</label>
                  <Select value={palette} onChange={(e) => setPalette(e.target.value as PaletteChoice)}>
                    <option value="clear-sky">{tSet("paletteClearSky")}</option>
                    <option value="ember">{tSet("paletteEmber")}</option>
                  </Select>
                  {process.env.NODE_ENV !== "production" && (
                    <Link href="/dev/palette" className="mt-1 inline-block text-[11px] text-[var(--accent)] underline">
                      {tSet("previewPaletteLink")}
                    </Link>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={demoMode}
                  onChange={(e) => setDemoMode(e.target.checked)}
                  className="accent-[var(--accent)]"
                />
                <span>{tSet("enableDemoLabel")}</span>
              </label>
            </Card>

            <Card id="settings-household" elevation="base" className="p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold">{tSet("householdSection")}</h2>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium mb-1">{tSet("householdSizeLabel")}</label>
                  <Input
                    type="number"
                    min={1}
                    max={30}
                    value={householdSize}
                    onChange={(e) => setHouseholdSize(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("sensitivityLabel")}</label>
                  <Select
                    value={sensitivity}
                    onChange={(e) => setSensitivity(e.target.value as "standard" | "elevated" | "high")}
                  >
                    <option value="standard">{tExp("sensStandard")}</option>
                    <option value="elevated">{tExp("sensElevated")}</option>
                    <option value="high">{tExp("sensHigh")}</option>
                  </Select>
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("budgetLabel")}</label>
                  <Select
                    value={budgetTier}
                    onChange={(e) => setBudgetTier(e.target.value as "free" | "affordable" | "medium" | "premium")}
                  >
                    <option value="free">{tSet("budgetFree")}</option>
                    <option value="affordable">{tSet("budgetAffordable")}</option>
                    <option value="medium">{tSet("budgetMedium")}</option>
                    <option value="premium">{tSet("budgetPremium")}</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium mb-1">{tSet("workScheduleLabel")}</label>
                  <Select value={workSchedule} onChange={(e) => setWorkSchedule(e.target.value)}>
                    <option value="standard_day">{tSet("schedStandard")}</option>
                    <option value="early_commute">{tSet("schedEarly")}</option>
                    <option value="work_from_home">{tSet("schedWfh")}</option>
                    <option value="shift_work">{tSet("schedShift")}</option>
                    <option value="weekend_flex">{tSet("schedFlex")}</option>
                  </Select>
                </div>
                <div>
                  <label className="block font-medium mb-1">{tSet("schoolScheduleLabel")}</label>
                  <Select value={schoolSchedule} onChange={(e) => setSchoolSchedule(e.target.value)}>
                    <option value="none">{tSet("schoolNone")}</option>
                    <option value="morning_dropoff">{tSet("schoolMorning")}</option>
                    <option value="full_day">{tSet("schoolFull")}</option>
                    <option value="afternoon_pickup">{tSet("schoolAfternoon")}</option>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={hasChildren} onChange={(e) => setHasChildren(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{tSet("childrenCheck")}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={hasOlderAdults} onChange={(e) => setHasOlderAdults(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{tSet("olderAdultsCheck")}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={filtrationAvailable} onChange={(e) => setFiltrationAvailable(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{tSet("hepaCheck")}</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={aiMemoryConsent} onChange={(e) => setAiMemoryConsent(e.target.checked)} className="accent-[var(--accent)]" />
                  <span>{tSet("aiConsentCheck")}</span>
                </label>
              </div>
            </Card>

            <Card id="settings-locations" elevation="base" className="p-5 space-y-3 text-xs">
              <h2 className="text-sm font-semibold">
                {tSet("locationsSection")} ({savedLocations.length})
              </h2>
              <ul className="space-y-2">
                {savedLocations.map((loc) => (
                  <li key={loc.id || loc.name} className="flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[var(--border)] p-2.5">
                    <div>
                      <span className="font-medium">{loc.name}</span>
                      {loc.is_default && <Badge variant="accent" className="ms-2">{tSet("defaultBadge")}</Badge>}
                    </div>
                    {loc.id && (
                      <div className="flex gap-2">
                        {!loc.is_default && (
                          <Button
                            size="sm"
                            type="button"
                            variant="outline"
                            onClick={async () => {
                              await apiFetch(`/api/locations/${loc.id}/default`, { method: "PUT" });
                              await refreshProfile();
                            }}
                          >
                            {tSet("setDefaultBtn")}
                          </Button>
                        )}
                        <Button
                          size="sm"
                          type="button"
                          variant="ghost"
                          onClick={async () => {
                            await apiFetch(`/api/locations/${loc.id}`, { method: "DELETE" });
                            await refreshProfile();
                          }}
                        >
                          {tCommon("remove")}
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </Card>

            <Card id="settings-privacy" elevation="base" className="p-5 space-y-3 text-xs">
              <h2 className="text-sm font-semibold">{tSet("privacySection")}</h2>
              <BackgroundAndA11ySettings />
              <div className="pt-2">
                <label className="block font-medium mb-1">{tSet("retentionLabel")}</label>
                <Input
                  type="number"
                  min={30}
                  max={1825}
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                  className="max-w-[200px]"
                />
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                <Button type="submit" loading={saving}>
                  {tSet("saveAll")}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    const token = getStoredToken();
                    const resp = await fetch("/api/export/records", {
                      headers: token ? { Authorization: `Bearer ${token}` } : {},
                      credentials: "include",
                    });
                    const blob = await resp.blob();
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "clearair-all-records.csv";
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tSet("exportCsv")}</span>
                </Button>
              </div>
            </Card>
          </form>

          <Card elevation="subtle" className="border-[var(--alert)]/60 p-5 space-y-3 text-xs">
            <h2 className="text-sm font-semibold text-[var(--alert)]">{tSet("dangerZoneTitle")}</h2>
            <p className="text-[var(--text-secondary)]">{tSet("dangerZoneDesc")}</p>
            {!confirmDelete ? (
              <Button type="button" variant="danger" size="sm" onClick={() => setConfirmDelete(true)}>
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tSet("deleteAccountBtn")}</span>
              </Button>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="danger" size="sm" onClick={handleDeleteAccount}>
                  {tSet("confirmDeleteBtn")}
                </Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setConfirmDelete(false)}>
                  {tCommon("cancel")}
                </Button>
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

export default function SettingsPage() {
  const { user, household, preferences, savedLocations, refreshProfile, logout } = useApp();
  const formKey = `${user?.id || "anon"}-${household?.onboarding_completed}-${preferences.language}`;
  return (
    <SettingsForm
      key={formKey}
      user={user}
      household={household}
      preferences={preferences}
      savedLocations={savedLocations}
      refreshProfile={refreshProfile}
      logout={logout}
    />
  );
}
