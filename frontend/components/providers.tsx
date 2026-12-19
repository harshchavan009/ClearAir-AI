"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Globe, X } from "lucide-react";
import { apiFetch, getStoredToken, setStoredToken } from "@/lib/api";
import { getLocaleMeta, isSupportedLocale, type SupportedLanguage } from "@/i18n/locales";
import { AqiTabStatus } from "@/components/environmental/AqiTabStatus";
import { getAqiAtmosphereBand } from "@/lib/labels";
import { fetchDirectOpenMeteoBundle } from "@/lib/open-meteo-fallback";
import type {
  AccessibilityPrefs,
  AqiStandard,
  BackgroundMode,
  EnvironmentalBundle,
  ExtendedPreferenceInfo,
  HouseholdInfo,
  NotificationItem,
  PaletteChoice,
  PinnedWindowItem,
  PreferenceInfo,
  SavedLocationItem,
  ThemeChoice,
  UserInfo,
} from "@/lib/types";

const DEFAULT_LOCATION: SavedLocationItem = {
  name: "New Delhi, Delhi, India",
  city: "New Delhi",
  state_region: "Delhi",
  country_code: "IN",
  latitude: 28.6139,
  longitude: 77.209,
  timezone: "Asia/Kolkata",
  is_default: true,
};

export interface ToastPayload {
  id?: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface AppContextValue {
  user: UserInfo | null;
  household: HouseholdInfo | null;
  preferences: PreferenceInfo;
  extendedPreferences: ExtendedPreferenceInfo;
  backgroundMode: BackgroundMode;
  palette: PaletteChoice;
  a11y: AccessibilityPrefs;
  localDigits: boolean;
  pinnedWindows: PinnedWindowItem[];
  savedLocations: SavedLocationItem[];
  activeLocation: SavedLocationItem;
  envBundle: EnvironmentalBundle | null;
  envLoading: boolean;
  isOffline: boolean;
  shortcutsOpen: boolean;
  notifications: NotificationItem[];
  unreadCount: number;
  authLoaded: boolean;
  isGuest: boolean;
  addSavedLocationLocally: (loc: SavedLocationItem) => void;
  setActiveLocation: (loc: SavedLocationItem) => void;
  reorderSavedLocations: (nextOrder: SavedLocationItem[]) => Promise<void>;
  setDemoMode: (enabled: boolean) => Promise<void>;
  setTheme: (theme: ThemeChoice) => Promise<void>;
  setPalette: (palette: PaletteChoice) => void;
  setLanguage: (lang: SupportedLanguage) => Promise<void>;
  setAqiStandard: (std: AqiStandard) => Promise<void>;
  setBackgroundMode: (mode: BackgroundMode) => Promise<void>;
  setA11y: (patch: Partial<AccessibilityPrefs>) => Promise<void>;
  togglePinnedWindow: (win: PinnedWindowItem) => Promise<void>;
  setShortcutsOpen: (open: boolean) => void;
  refreshEnvironment: (force?: boolean) => Promise<void>;
  refreshProfile: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  showToast: (toast: ToastPayload) => void;
  logout: () => Promise<void>;
}

const DEFAULT_PREFS: PreferenceInfo = {
  theme: "light",
  language: "en",
  aqi_standard: "cpcb_india",
  demo_mode_enabled: false,
  data_retention_days: 365,
  location_consent: false,
};

const DEFAULT_EXTENDED: ExtendedPreferenceInfo = {
  background_mode: "video",
  reduce_motion: false,
  high_contrast: false,
  large_text: false,
  email_digest_enabled: false,
  push_enabled: false,
  pinned_windows: [],
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

function setCookie(name: string, value: string, maxAgeSeconds = 31536000) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax`;
}

export function AppProvider({
  children,
  initialLocale = "en",
  suggestedLocale = null,
}: {
  children: React.ReactNode;
  initialLocale?: SupportedLanguage;
  suggestedLocale?: SupportedLanguage | null;
}) {
  const router = useRouter();
  const tCommon = useTranslations("common");
  const [user, setUser] = useState<UserInfo | null>(null);
  const [household, setHousehold] = useState<HouseholdInfo | null>(null);
  const [preferences, setPreferences] = useState<PreferenceInfo>(() => ({
    ...DEFAULT_PREFS,
    language: initialLocale,
  }));
  const [extendedPreferences, setExtendedPreferences] = useState<ExtendedPreferenceInfo>(DEFAULT_EXTENDED);
  const [palette, setPaletteState] = useState<PaletteChoice>("clear-sky");
  const [localDigits, setLocalDigits] = useState<boolean>(false);
  const [savedLocations, setSavedLocations] = useState<SavedLocationItem[]>([DEFAULT_LOCATION]);
  const [activeLocation, setActiveLocationState] = useState<SavedLocationItem>(DEFAULT_LOCATION);
  const [envBundle, setEnvBundle] = useState<EnvironmentalBundle | null>(null);
  const [envLoading, setEnvLoading] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [authLoaded, setAuthLoaded] = useState<boolean>(false);
  const [pendingSuggestedLocale, setPendingSuggestedLocale] = useState<SupportedLanguage | null>(
    suggestedLocale
  );
  const [activeToast, setActiveToast] = useState<ToastPayload | null>(null);

  const activeLocationRef = useRef(activeLocation);
  const demoRef = useRef(preferences.demo_mode_enabled);
  const localeRef = useRef<SupportedLanguage>(initialLocale);
  const preferencesRef = useRef<PreferenceInfo>(preferences);
  const toastTimerRef = useRef<number | null>(null);
  const envAbortRef = useRef<AbortController | null>(null);
  const envSeqRef = useRef<number>(0);

  useEffect(() => {
    activeLocationRef.current = activeLocation;
    demoRef.current = preferences.demo_mode_enabled;
    localeRef.current = preferences.language;
    preferencesRef.current = preferences;
  }, [activeLocation, preferences]);

  const showToast = useCallback((toast: ToastPayload) => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setActiveToast({ ...toast, id: toast.id || String(Date.now()) });
    toastTimerRef.current = window.setTimeout(() => {
      setActiveToast(null);
    }, 5500);
  }, []);

  // Apply light-first theme class explicitly (Light always default unless Dark or System explicitly saved)
  useEffect(() => {
    const root = document.documentElement;
    const apply = (mode: ThemeChoice) => {
      if (mode === "dark") {
        root.classList.add("dark");
      } else if (mode === "light") {
        root.classList.remove("dark");
      } else {
        const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
        root.classList.toggle("dark", prefersDark);
      }
    };
    apply(preferences.theme);
  }, [preferences.theme]);

  // Apply palette dataset
  useEffect(() => {
    if (palette === "ember") {
      document.documentElement.dataset.palette = "ember";
    } else {
      delete document.documentElement.dataset.palette;
    }
  }, [palette]);

  // Sync <html> lang, dir, script dynamically on client transitions
  useEffect(() => {
    const meta = getLocaleMeta(preferences.language);
    const root = document.documentElement;
    root.lang = preferences.language === "xx" ? "en-XA" : preferences.language;
    root.dir = meta.dir;
    root.dataset.script = meta.script === "latin" ? "latin" : "indic";
  }, [preferences.language]);

  // Apply accessibility attributes cleanly to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.reduceMotion = String(extendedPreferences.reduce_motion);
    root.dataset.highContrast = String(extendedPreferences.high_contrast);
    root.dataset.largeText = String(extendedPreferences.large_text);
  }, [extendedPreferences.reduce_motion, extendedPreferences.high_contrast, extendedPreferences.large_text]);

  // Register PWA Service Worker & online/offline listeners + `?` shortcuts key
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    const updateNet = () => setIsOffline(!navigator.onLine);
    Promise.resolve().then(updateNet);
    window.addEventListener("online", updateNet);
    window.addEventListener("offline", updateNet);

    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const editable = (e.target as HTMLElement | null)?.isContentEditable;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || editable) return;
      if (e.key === "?" && !e.metaKey && !e.ctrlKey && !e.altKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("online", updateNet);
      window.removeEventListener("offline", updateNet);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  // Smoothly adapt ambient atmospheric haze to selected location's AQI band
  useEffect(() => {
    const cur = envBundle?.current;
    const block =
      preferences.aqi_standard === "cpcb_india"
        ? cur?.indices?.cpcb_official?.eligible
          ? cur.indices.cpcb_official
          : cur?.indices?.cpcb_indicative
        : cur?.indices?.us_epa;
    document.documentElement.dataset.aqiBand = getAqiAtmosphereBand(
      block?.aqi ?? null,
      preferences.aqi_standard
    );
  }, [envBundle, preferences.aqi_standard]);

  const refreshNotifications = useCallback(async () => {
    if (!user) return;
    try {
      const res = await apiFetch<{ unread_count: number; notifications: NotificationItem[] }>("/api/notifications");
      setNotifications(res.notifications);
      setUnreadCount(res.unread_count);
    } catch {
      // ignore background fetch errors
    }
  }, [user]);

  const refreshEnvironment = useCallback(
    async (force = false) => {
      if (envAbortRef.current) {
        envAbortRef.current.abort();
      }
      const ctrl = new AbortController();
      envAbortRef.current = ctrl;
      const reqSeq = ++envSeqRef.current;

      const loc = activeLocationRef.current;
      const demo = demoRef.current;
      setEnvLoading(true);
      try {
        const q = new URLSearchParams({
          lat: String(loc.latitude),
          lon: String(loc.longitude),
          label: loc.name,
          demo: String(demo),
          refresh: String(force),
        });
        const [curRes, fcRes, histRes] = await Promise.allSettled([
          apiFetch<EnvironmentalBundle>(`/api/air-quality/current?${q.toString()}`, { signal: ctrl.signal }),
          apiFetch<{ forecast: EnvironmentalBundle["forecast"] }>(`/api/air-quality/forecast?${q.toString()}`, { signal: ctrl.signal }),
          apiFetch<{ history: EnvironmentalBundle["history"] }>(`/api/air-quality/history?${q.toString()}`, { signal: ctrl.signal }),
        ]);
        if (reqSeq !== envSeqRef.current) return;
        if (curRes.status !== "fulfilled") {
          throw curRes.reason;
        }
        const cur = curRes.value;
        const fc = fcRes.status === "fulfilled" ? fcRes.value : { forecast: [] };
        const hist = histRes.status === "fulfilled" ? histRes.value : { history: [] };
        let merged: EnvironmentalBundle = {
          ...cur,
          forecast: fc.forecast || [],
          history: hist.history || [],
        };
        if (!merged.available && !demo) {
          const directBundle = await fetchDirectOpenMeteoBundle(
            loc.latitude,
            loc.longitude,
            loc.name,
            ctrl.signal
          );
          if (reqSeq !== envSeqRef.current) return;
          if (directBundle) {
            merged = directBundle;
          }
        }
        setEnvBundle(merged);
        setIsOffline(false);
        if (typeof window !== "undefined" && merged.available) {
          try {
            window.localStorage.setItem("clearair_last_known_bundle", JSON.stringify(merged));
          } catch {
            // ignore storage quota errors
          }
        }
      } catch (err) {
        if (reqSeq !== envSeqRef.current || (err instanceof DOMException && err.name === "AbortError")) {
          return;
        }
        if (!demo) {
          const directBundle = await fetchDirectOpenMeteoBundle(
            loc.latitude,
            loc.longitude,
            loc.name,
            ctrl.signal
          );
          if (reqSeq !== envSeqRef.current) return;
          if (directBundle) {
            setEnvBundle(directBundle);
            setIsOffline(false);
            return;
          }
        }
        let cached: EnvironmentalBundle | null = null;
        if (typeof window !== "undefined") {
          try {
            const raw = window.localStorage.getItem("clearair_last_known_bundle");
            if (raw) cached = JSON.parse(raw) as EnvironmentalBundle;
          } catch {
            cached = null;
          }
        }
        if (cached && cached.current) {
          setEnvBundle({
            ...cached,
            unavailable_reason: `Cached readings from ${new Date(cached.current.observed_at).toLocaleString()}.`,
          });
        } else {
          setEnvBundle({
            available: false,
            mode: demo ? "demo" : "live",
            current: null,
            station_observation: null,
            history: [],
            forecast: [],
            stations: [],
            provider_status: {},
            unavailable_reason: "Unable to reach ClearAir telemetry right now.",
          });
        }
      } finally {
        setEnvLoading(false);
      }
    },
    []
  );

  const refreshProfile = useCallback(async () => {
    try {
      const sess = await apiFetch<{ authenticated: boolean }>("/api/auth/session");
      if (!sess.authenticated) {
        setUser(null);
        setHousehold(null);
        return;
      }
      const data = await apiFetch<{
        user: UserInfo;
        household: HouseholdInfo;
        preferences: PreferenceInfo;
        extended_preferences?: ExtendedPreferenceInfo;
        saved_locations: SavedLocationItem[];
      }>("/api/profile");
      if (
        (data.user?.is_demo_account || data.user?.email?.endsWith("@demo.clearair.local")) &&
        typeof window !== "undefined" &&
        window.localStorage.getItem("clearair_demo_opt_in") !== "1"
      ) {
        setStoredToken(null);
        setUser(null);
        setHousehold(null);
        return;
      }
      setUser(data.user);
      setHousehold(data.household);

      // Keep active explicit locale (from URL / NEXT_LOCALE cookie) rather than reverting to English!
      const activeUiLocale = localeRef.current;
      const mergedTheme: ThemeChoice =
        data.preferences.theme === "dark" || data.preferences.theme === "system"
          ? data.preferences.theme
          : "light";
      const mergedLang: SupportedLanguage =
        activeUiLocale !== "en"
          ? activeUiLocale
          : isSupportedLocale(data.preferences.language)
            ? data.preferences.language
            : "en";

      setPreferences({
        ...data.preferences,
        theme: mergedTheme,
        language: mergedLang,
      });

      if (data.extended_preferences) {
        setExtendedPreferences(data.extended_preferences);
      }
      if (data.saved_locations.length > 0) {
        let mergedLocations = data.saved_locations;
        if (typeof window !== "undefined") {
          const guestRaw = window.localStorage.getItem("clearair_guest_locations");
          if (guestRaw) {
            try {
              const guestLocs = JSON.parse(guestRaw) as SavedLocationItem[];
              const extras = guestLocs.filter(
                (gl) => !data.saved_locations.some((dl) => dl.name === gl.name)
              );
              for (const extra of extras.slice(0, 5)) {
                await apiFetch("/api/locations", {
                  method: "POST",
                  body: JSON.stringify({ ...extra, is_default: false }),
                }).catch(() => {});
              }
              if (extras.length > 0) {
                const reloaded = await apiFetch<{ saved_locations: SavedLocationItem[] }>("/api/profile");
                mergedLocations = reloaded.saved_locations || data.saved_locations;
              }
              window.localStorage.removeItem("clearair_guest_locations");
            } catch {
              // ignore malformed guest cache
            }
          }
        }
        setSavedLocations(mergedLocations);
        const def = mergedLocations.find((l) => l.is_default) || mergedLocations[0];
        setActiveLocationState(def);
        activeLocationRef.current = def;
      }
      demoRef.current = data.preferences.demo_mode_enabled;
    } catch {
      setUser(null);
      setHousehold(null);
    } finally {
      setAuthLoaded(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const savedDemo = typeof window !== "undefined" ? window.localStorage.getItem("clearair_demo_mode") : null;
    const savedTheme = typeof window !== "undefined" ? window.localStorage.getItem("clearair_theme") : null;
    const savedBg = typeof window !== "undefined" ? window.localStorage.getItem("clearair_bg_mode") : null;
    const savedA11y = typeof window !== "undefined" ? window.localStorage.getItem("clearair_a11y") : null;
    const savedPalette = typeof window !== "undefined" ? window.localStorage.getItem("clearair_palette") : null;
    const savedDigits = typeof window !== "undefined" ? window.localStorage.getItem("clearair_local_digits") : null;
    const savedGuestLocs = typeof window !== "undefined" ? window.localStorage.getItem("clearair_guest_locations") : null;

    Promise.resolve().then(async () => {
      if (!active) return;
      if (savedGuestLocs) {
        try {
          const parsedLocs = JSON.parse(savedGuestLocs) as SavedLocationItem[];
          if (Array.isArray(parsedLocs) && parsedLocs.length > 0) {
            setSavedLocations(parsedLocs);
            const def = parsedLocs.find((l) => l.is_default) || parsedLocs[0];
            setActiveLocationState(def);
            activeLocationRef.current = def;
          }
        } catch {
          // ignore invalid guest locations
        }
      }
      const demoOptIn = typeof window !== "undefined" && window.localStorage.getItem("clearair_demo_opt_in") === "1";
      if (savedDemo === "true" && demoOptIn) {
        setPreferences((prev) => ({ ...prev, demo_mode_enabled: true }));
        demoRef.current = true;
      } else if (savedDemo === "true" && typeof window !== "undefined") {
        window.localStorage.removeItem("clearair_demo_mode");
      }
      if (savedTheme === "light" || savedTheme === "dark" || savedTheme === "system") {
        setPreferences((prev) => ({ ...prev, theme: savedTheme }));
      }
      if (savedPalette === "ember" || savedPalette === "clear-sky") {
        setPaletteState(savedPalette);
      }
      if (savedDigits === "true") {
        setLocalDigits(true);
      }
      if (savedBg === "video" || savedBg === "still" || savedBg === "off") {
        setExtendedPreferences((prev) => ({ ...prev, background_mode: savedBg }));
      }
      if (savedA11y) {
        try {
          const parsed = JSON.parse(savedA11y) as Partial<AccessibilityPrefs>;
          setExtendedPreferences((prev) => ({
            ...prev,
            reduce_motion: Boolean(parsed.reduceMotion),
            high_contrast: Boolean(parsed.highContrast),
            large_text: Boolean(parsed.largeText),
          }));
        } catch {
          // ignore malformed local preference
        }
      }
      await refreshProfile();
      if (active) await refreshEnvironment();
    });
    return () => {
      active = false;
    };
  }, [refreshProfile, refreshEnvironment]);

  useEffect(() => {
    const intervalId = window.setInterval(() => {
      refreshEnvironment(false);
    }, 300000);

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        refreshEnvironment(false);
        refreshNotifications();
      }
    };
    const onFocus = () => {
      refreshEnvironment(false);
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", onFocus);
    };
  }, [refreshEnvironment, refreshNotifications]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.resolve().then(() => {
      if (active) refreshNotifications();
    });
    const token = getStoredToken();
    if (!token && typeof document === "undefined") return;

    const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL || "";
    const es = new EventSource(`${apiBase}/api/notifications/stream`, { withCredentials: true });
    es.onmessage = (evt) => {
      try {
        const data = JSON.parse(evt.data);
        if (data?.id) {
          setNotifications((prev) => [data, ...prev]);
          setUnreadCount((c) => c + 1);
        }
      } catch {
        // ignore keepalives
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [user, refreshNotifications]);

  const addSavedLocationLocally = useCallback((loc: SavedLocationItem) => {
    setSavedLocations((prev) => {
      const filtered = prev.filter((item) => item.name !== loc.name);
      const next = [{ ...loc, is_default: true }, ...filtered.map((item) => ({ ...item, is_default: false }))].slice(0, 8);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("clearair_guest_locations", JSON.stringify(next));
      }
      return next;
    });
  }, []);

  const setActiveLocation = useCallback(
    (loc: SavedLocationItem) => {
      setActiveLocationState(loc);
      activeLocationRef.current = loc;
      refreshEnvironment(false);
    },
    [refreshEnvironment]
  );

  const reorderSavedLocations = useCallback(
    async (nextOrder: SavedLocationItem[]) => {
      setSavedLocations(nextOrder);
      if (user) {
        try {
          await apiFetch("/api/profile", {
            method: "PUT",
            body: JSON.stringify({ saved_locations: nextOrder }),
          });
        } catch {
          // keep local order cleanly
        }
      } else if (typeof window !== "undefined") {
        window.localStorage.setItem("clearair_guest_locations", JSON.stringify(nextOrder));
      }
    },
    [user]
  );

  const persistPref = useCallback(
    async (patch: Partial<PreferenceInfo>) => {
      const next = { ...preferencesRef.current, ...patch };
      preferencesRef.current = next;
      setPreferences(next);
      demoRef.current = next.demo_mode_enabled;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("clearair_demo_mode", String(next.demo_mode_enabled));
        window.localStorage.setItem("clearair_lang", next.language);
        window.localStorage.setItem("clearair_theme", next.theme);
      }
      if (user) {
        try {
          await apiFetch("/api/profile", {
            method: "PUT",
            body: JSON.stringify({
              preferences: {
                ...next,
                language: next.language === "xx" ? "en" : next.language,
              },
            }),
          });
        } catch {
          // ignore offline preference failure
        }
      }
    },
    [user]
  );

  const persistExtended = useCallback(
    async (patch: Partial<ExtendedPreferenceInfo>) => {
      const next = { ...extendedPreferences, ...patch };
      setExtendedPreferences(next);
      if (typeof window !== "undefined") {
        window.localStorage.setItem("clearair_bg_mode", next.background_mode);
        window.localStorage.setItem(
          "clearair_a11y",
          JSON.stringify({
            reduceMotion: next.reduce_motion,
            highContrast: next.high_contrast,
            largeText: next.large_text,
          })
        );
      }
      if (user) {
        try {
          await apiFetch("/api/profile", {
            method: "PUT",
            body: JSON.stringify({ extended_preferences: next }),
          });
        } catch {
          // ignore offline persistence failure
        }
      }
    },
    [extendedPreferences, user]
  );

  const setDemoMode = useCallback(
    async (enabled: boolean) => {
      await persistPref({ demo_mode_enabled: enabled });
      await refreshEnvironment(true);
    },
    [persistPref, refreshEnvironment]
  );

  const setTheme = useCallback(
    async (theme: ThemeChoice) => {
      await persistPref({ theme });
    },
    [persistPref]
  );

  const setPalette = useCallback((nextPalette: PaletteChoice) => {
    setPaletteState(nextPalette);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("clearair_palette", nextPalette);
    }
  }, []);

  const setLanguage = useCallback(
    async (language: SupportedLanguage) => {
      setCookie("NEXT_LOCALE", language);
      setCookie("clearair_locale_dismissed", "1");
      setPendingSuggestedLocale(null);
      await persistPref({ language });

      // If current path has an explicit locale prefix (e.g. /hi/dashboard), navigate to the new prefix
      if (typeof window !== "undefined") {
        const parts = window.location.pathname.split("/").filter(Boolean);
        if (parts.length > 0 && isSupportedLocale(parts[0])) {
          const rest = parts.slice(1).join("/");
          const nextPath = rest ? `/${language}/${rest}` : `/${language}`;
          router.push(`${nextPath}${window.location.search}`);
        } else {
          router.refresh();
        }
      } else {
        router.refresh();
      }
    },
    [persistPref, router]
  );

  const setAqiStandard = useCallback(
    async (aqi_standard: AqiStandard) => {
      await persistPref({ aqi_standard });
    },
    [persistPref]
  );

  const setBackgroundMode = useCallback(
    async (background_mode: BackgroundMode) => {
      await persistExtended({ background_mode });
    },
    [persistExtended]
  );

  const setA11y = useCallback(
    async (patch: Partial<AccessibilityPrefs>) => {
      if (typeof patch.localDigits === "boolean") {
        setLocalDigits(patch.localDigits);
        if (typeof window !== "undefined") {
          window.localStorage.setItem("clearair_local_digits", String(patch.localDigits));
        }
      }
      await persistExtended({
        reduce_motion: patch.reduceMotion ?? extendedPreferences.reduce_motion,
        high_contrast: patch.highContrast ?? extendedPreferences.high_contrast,
        large_text: patch.largeText ?? extendedPreferences.large_text,
      });
    },
    [persistExtended, extendedPreferences.reduce_motion, extendedPreferences.high_contrast, extendedPreferences.large_text]
  );

  const togglePinnedWindow = useCallback(
    async (win: PinnedWindowItem) => {
      const exists = extendedPreferences.pinned_windows.some((w) => w.id === win.id);
      const prev = extendedPreferences.pinned_windows;
      const next = exists ? prev.filter((w) => w.id !== win.id) : [win, ...prev].slice(0, 12);
      await persistExtended({ pinned_windows: next });
      if (exists) {
        showToast({
          message: win.title,
          actionLabel: tCommon("undo"),
          onAction: () => {
            persistExtended({ pinned_windows: prev });
          },
        });
      }
    },
    [persistExtended, extendedPreferences.pinned_windows, showToast, tCommon]
  );

  const markNotificationRead = useCallback(async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "POST" });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: true } : n)));
      setUnreadCount((c) => Math.max(0, c - 1));
    } catch {
      // ignore
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unreadIds = notifications.filter((n) => !n.is_read).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
    await Promise.allSettled(
      unreadIds.map((id) => apiFetch(`/api/notifications/${id}/read`, { method: "POST" }))
    );
  }, [notifications]);

  const logout = useCallback(async () => {
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    setStoredToken(null);
    setUser(null);
    setHousehold(null);
    setNotifications([]);
    setUnreadCount(0);
  }, []);

  const a11yState: AccessibilityPrefs = {
    reduceMotion: extendedPreferences.reduce_motion,
    highContrast: extendedPreferences.high_contrast,
    largeText: extendedPreferences.large_text,
    localDigits,
  };

  const suggestedMeta = pendingSuggestedLocale ? getLocaleMeta(pendingSuggestedLocale) : null;

  return (
    <MotionConfig reducedMotion={a11yState.reduceMotion ? "always" : "user"}>
      <AppContext.Provider
        value={{
          user,
          household,
          preferences,
          extendedPreferences,
          backgroundMode: extendedPreferences.background_mode,
          palette,
          a11y: a11yState,
          localDigits,
          pinnedWindows: extendedPreferences.pinned_windows,
          savedLocations,
          activeLocation,
          envBundle,
          envLoading,
          isOffline,
          shortcutsOpen,
          notifications,
          unreadCount,
          authLoaded,
          isGuest: authLoaded && !user,
          addSavedLocationLocally,
          setActiveLocation,
          reorderSavedLocations,
          setDemoMode,
          setTheme,
          setPalette,
          setLanguage,
          setAqiStandard,
          setBackgroundMode,
          setA11y,
          togglePinnedWindow,
          setShortcutsOpen,
          refreshEnvironment,
          refreshProfile,
          refreshNotifications,
          markNotificationRead,
          markAllNotificationsRead,
          showToast,
          logout,
        }}
      >
        {pendingSuggestedLocale &&
        suggestedMeta &&
        pendingSuggestedLocale !== preferences.language ? (
          <div className="no-print border-b border-[var(--border)] bg-[var(--accent-soft)] px-4 py-2 text-xs text-[var(--text-primary)]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-medium">
                <Globe className="h-3.5 w-3.5 text-[var(--accent)]" />
                <span>
                  {tCommon("localeSuggestion", { language: suggestedMeta.nativeName })}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setLanguage(pendingSuggestedLocale)}
                  className="rounded-lg bg-[var(--accent)] px-2.5 py-1 text-xs font-semibold text-[var(--on-accent)] hover:bg-[var(--accent-hover)]"
                >
                  {tCommon("accept")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCookie("clearair_locale_dismissed", "1");
                    setPendingSuggestedLocale(null);
                  }}
                  aria-label={tCommon("dismiss")}
                  className="inline-flex items-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-1 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-3 w-3" />
                  <span>{tCommon("dismiss")}</span>
                </button>
              </div>
            </div>
          </div>
        ) : null}

        <AqiTabStatus />
        {children}

        {activeToast ? (
          <div
            role="status"
            aria-live="polite"
            className="no-print fixed bottom-4 end-4 z-50 flex items-center gap-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-overlay)] px-4 py-2.5 text-sm text-[var(--text-primary)] shadow-[var(--shadow-overlay)]"
          >
            <span>{activeToast.message}</span>
            {activeToast.onAction && activeToast.actionLabel ? (
              <button
                type="button"
                onClick={() => {
                  activeToast.onAction?.();
                  setActiveToast(null);
                }}
                className="rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)] hover:opacity-90"
              >
                {activeToast.actionLabel}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setActiveToast(null)}
              aria-label={tCommon("close")}
              className="rounded p-1 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
      </AppContext.Provider>
    </MotionConfig>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
