"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  Compass,
  FlaskConical,
  Home,
  Keyboard,
  LayoutDashboard,
  Leaf,
  LogOut,
  MapPin,
  Menu,
  MessageSquareText,
  Radio,
  Search,
  Settings,
  ShieldCheck,
  TrainFront,
  Users,
  WifiOff,
  Wind,
  X,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { DisplayMenu } from "@/components/layout/DisplayMenu";
import { GuidedTour } from "@/components/layout/GuidedTour";
import { Badge, Button } from "@/components/ui/primitives";
import { formatRelativeMinutes } from "@/lib/utils";
import type { ThemeChoice } from "@/lib/types";

const COLLAPSE_STORAGE_KEY = "clearair_sidebar_collapsed";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const tCommon = useTranslations("common");
  const tNav = useTranslations("nav");
  const tDisp = useTranslations("display");
  const tAlerts = useTranslations("alerts");

  const {
    user,
    authLoaded,
    preferences,
    shortcutsOpen,
    activeLocation,
    savedLocations,
    envBundle,
    isOffline,
    setActiveLocation,
    setDemoMode,
    setTheme,
    setShortcutsOpen,
    unreadCount,
    notifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useApp();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const signingOutRef = React.useRef(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(COLLAPSE_STORAGE_KEY);
    if (saved === "true") {
      Promise.resolve().then(() => setCollapsed(true));
    }
  }, []);

  const toggleCollapse = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(COLLAPSE_STORAGE_KEY, String(next));
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((o) => !o);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setNotifOpen(false);
        setProfileMenuOpen(false);
        setShortcutsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setShortcutsOpen]);

  const navGroups = useMemo(
    () => [
      {
        label: tNav("intelligenceGroup"),
        items: [
          { href: "/dashboard", label: tNav("overview"), icon: LayoutDashboard },
          { href: "/dashboard/air-quality", label: tNav("airQuality"), icon: Wind },
          { href: "/dashboard/daily-plan", label: tNav("dailyPlan"), icon: CalendarClock },
          { href: "/dashboard/exposure-advisor", label: tNav("exposure"), icon: ShieldCheck },
          { href: "/dashboard/assistant", label: tNav("assistant"), icon: MessageSquareText },
        ],
      },
      {
        label: tNav("homeGroup"),
        items: [
          { href: "/dashboard/indoor-air", label: tNav("indoorAir"), icon: Home },
          { href: "/dashboard/sustainable-living", label: tNav("sustainable"), icon: Leaf },
          { href: "/dashboard/commute", label: tNav("commute"), icon: TrainFront },
          { href: "/dashboard/impact", label: tNav("impact"), icon: BarChart3 },
        ],
      },
      {
        label: tNav("accountGroup"),
        items: [
          { href: "/dashboard/community", label: tNav("community"), icon: Users },
          { href: "/dashboard/learn", label: tNav("learn"), icon: BookOpen },
          { href: "/dashboard/alerts", label: tNav("alerts"), icon: Bell },
          { href: "/dashboard/settings", label: tNav("settings"), icon: Settings },
          { href: "/methodology", label: tNav("methodology"), icon: FlaskConical },
          { href: "/status", label: tNav("status"), icon: Radio },
          { href: "/engineering", label: tNav("engineering"), icon: Activity },
          { href: "/api-docs", label: tNav("apiDocs"), icon: Search },
        ],
      },
    ],
    [tNav]
  );

  const allNavItems = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const filteredCmdItems = allNavItems.filter((item) =>
    item.label.toLowerCase().includes(cmdQuery.trim().toLowerCase())
  );

  const activeAqiPreview = useMemo(() => {
    const cur = envBundle?.current;
    if (!cur) return null;
    const block =
      preferences.aqi_standard === "cpcb_india"
        ? cur.indices.cpcb_official?.eligible
          ? cur.indices.cpcb_official
          : cur.indices.cpcb_indicative
        : cur.indices.us_epa;
    return block?.aqi ?? null;
  }, [envBundle, preferences.aqi_standard]);

  const unreadNotifications = notifications.filter((n) => !n.is_read);
  const earlierNotifications = notifications.filter((n) => n.is_read);

  if (!authLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--bg-page)] text-sm text-[var(--text-secondary)]">
        {tCommon("loading")}
      </div>
    );
  }

  return (
    <div className="atmosphere-backdrop relative flex min-h-screen overflow-x-hidden bg-[var(--bg-page)] text-[var(--text-primary)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 rounded-[8px] bg-[var(--accent)] px-3 py-2 text-xs font-semibold text-[var(--on-accent)] shadow-lg"
      >
        Skip to content
      </a>
      <AtmosphereBackground variant="shell" showCaption={false} className="fixed inset-0 z-0" />

      {/* Desktop Sidebar */}
      <aside
        className={`relative z-10 hidden md:flex flex-col border-e border-[var(--border)] bg-[var(--bg-surface)]/95 backdrop-blur-xs transition-[width] duration-200 ${
          collapsed ? "w-[68px]" : "w-[238px]"
        }`}
        aria-label={tNav("intelligenceGroup")}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-3">
          <Link href="/dashboard" className="flex items-center overflow-hidden">
            <BrandLogo compact={collapsed} />
          </Link>
          <button
            type="button"
            onClick={toggleCollapse}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)]"
          >
            {collapsed ? (
              <ChevronRight className="rtl-flip h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="rtl-flip h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-2.5 py-3 space-y-5">
          {navGroups.map((group) => (
            <div key={group.label}>
              {!collapsed && (
                <div className="mb-1.5 px-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  {group.label}
                </div>
              )}
              <ul className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-label={item.label}
                        aria-current={active ? "page" : undefined}
                        title={collapsed ? item.label : undefined}
                        className={`group relative flex items-center gap-2.5 rounded-[8px] px-2.5 py-2 text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--focus-ring)] ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                        {!collapsed ? (
                          <span className="truncate">{item.label}</span>
                        ) : (
                          <span
                            role="tooltip"
                            className="pointer-events-none invisible absolute start-full top-1/2 z-50 ms-2 -translate-y-1/2 whitespace-nowrap rounded-[6px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] px-2.5 py-1 text-xs font-medium text-[var(--text-primary)] opacity-0 shadow-md transition-opacity group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100"
                          >
                            {item.label}
                          </span>
                        )}
                        {!collapsed && item.href === "/dashboard/alerts" && unreadCount > 0 && (
                          <span className="ms-auto rounded-[4px] bg-[var(--alert)] px-1.5 py-0.5 text-[10px] font-semibold text-white tabular-nums">
                            {unreadCount}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {!collapsed && (
          <div className="border-t border-[var(--border)] p-3 text-xs space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-medium text-[var(--text-secondary)]">{tDisp("dataModeTitle")}</span>
              <button
                type="button"
                onClick={() => setDemoMode(!preferences.demo_mode_enabled)}
                className={`rounded-[6px] px-2 py-1 text-[11px] font-semibold border transition-colors ${
                  preferences.demo_mode_enabled
                    ? "border-[var(--warning)]/40 bg-[var(--aqi-moderate-bg)] text-[var(--warning)]"
                    : "border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent)]"
                }`}
              >
                {preferences.demo_mode_enabled ? tDisp("modeDemo") : tDisp("modeLive")}
              </button>
            </div>
            <p className="text-[11px] text-[var(--text-secondary)]">
              <kbd className="rounded-[4px] border border-[var(--border)] px-1 font-mono text-[10px]">
                Cmd+K
              </kbd>
            </p>
          </div>
        )}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/35" onClick={() => setMobileMenuOpen(false)} />
          <div className="relative z-10 flex w-[272px] flex-col bg-[var(--bg-surface)] border-e border-[var(--border)]">
            <div className="flex h-14 items-center justify-between border-b border-[var(--border)] px-4">
              <BrandLogo />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-[8px]"
                aria-label={tCommon("close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto p-3 space-y-4">
              {navGroups.map((g) => (
                <div key={g.label}>
                  <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {g.label}
                  </div>
                  {g.items.map((item) => {
                    const Icon = item.icon;
                    const active = pathname === item.href;
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className={`flex min-h-[44px] items-center gap-3 rounded-[8px] px-3 text-sm font-medium ${
                          active
                            ? "bg-[var(--accent-soft)] text-[var(--accent)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        <Icon className="h-4 w-4" aria-hidden="true" />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              ))}
            </nav>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        {/* Consolidated Top Bar: Location, Quick Jump, DisplayMenu, Notifications, Profile */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2.5 border-b border-[var(--border)] bg-[var(--bg-surface)]/92 px-4 backdrop-blur-md">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] border border-[var(--border)] md:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="flex items-center gap-1.5 rounded-[8px] border border-[var(--border)] bg-[var(--bg-page)] px-2.5 py-1.5 max-w-[215px]">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <select
                aria-label="Active location"
                value={activeLocation.name}
                onChange={(e) => {
                  const found = savedLocations.find((l) => l.name === e.target.value);
                  if (found) setActiveLocation(found);
                }}
                className="truncate bg-transparent text-xs font-medium text-[var(--text-primary)] focus:outline-none"
              >
                {!savedLocations.some((l) => l.name === activeLocation.name) && (
                  <option value={activeLocation.name}>{activeLocation.city}</option>
                )}
                {savedLocations.map((l, i) => (
                  <option key={l.id || i} value={l.name}>
                    {l.city} ({l.country_code})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden sm:inline-flex items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-page)] px-3 py-1.5 text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{tDisp("quickJump")}</span>
              <kbd className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-surface)] px-1.5 py-0.5 font-mono text-[10px]">
                Cmd+K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {/* 60-Second Interactive Architecture Tour */}
            <GuidedTour />
            {/* Single Consolidated Display Menu */}
            <DisplayMenu showDataMode />

            {/* Grouped Realtime Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((o) => !o)}
                aria-label={tNav("alerts")}
                className="relative inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -end-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-[4px] bg-[var(--alert)] px-1 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute end-0 mt-2 w-80 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3 shadow-[var(--shadow-overlay)] z-50">
                  <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
                    <span className="text-xs font-semibold">{tNav("alerts")}</span>
                    <div className="flex items-center gap-2">
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent)] hover:underline"
                        >
                          <CheckCheck className="h-3 w-3" />
                          <span>{tAlerts("markAllRead")}</span>
                        </button>
                      )}
                      <Link
                        href="/dashboard/alerts"
                        onClick={() => setNotifOpen(false)}
                        className="text-[11px] text-[var(--text-secondary)] underline"
                      >
                        {tNav("settings")}
                      </Link>
                    </div>
                  </div>
                  <div className="mt-2 max-h-64 space-y-2 overflow-y-auto">
                    {notifications.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--text-secondary)]">
                        {tCommon("notAvailable")}
                      </p>
                    ) : (
                      <>
                        {unreadNotifications.slice(0, 4).map((n) => (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => markNotificationRead(n.id)}
                            className="w-full rounded-[8px] border border-[var(--accent)] bg-[var(--accent-soft)]/60 p-2.5 text-start text-xs"
                          >
                            <div className="font-semibold text-[var(--text-primary)]">{n.title}</div>
                            <p className="mt-0.5 text-[var(--text-secondary)]">{n.message}</p>
                            <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                              {n.source_label} ({formatRelativeMinutes(n.observed_at, preferences.language)})
                            </div>
                          </button>
                        ))}
                        {earlierNotifications.slice(0, 3).map((n) => (
                          <div
                            key={n.id}
                            className="w-full rounded-[8px] border border-[var(--border)] bg-[var(--bg-page)] p-2.5 text-start text-xs opacity-80"
                          >
                            <div className="font-semibold text-[var(--text-primary)]">{n.title}</div>
                            <p className="mt-0.5 text-[var(--text-secondary)]">{n.message}</p>
                            <div className="mt-1 text-[10px] text-[var(--text-secondary)]">
                              {n.source_label} ({formatRelativeMinutes(n.observed_at, preferences.language)})
                            </div>
                          </div>
                        ))}
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setProfileMenuOpen((o) => !o)}
                aria-label={tDisp("settingsHousehold")}
                className="inline-flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 text-xs font-medium hover:bg-[var(--bg-subtle)]"
              >
                <span className="flex h-5 w-5 items-center justify-center rounded-[4px] bg-[var(--accent)] text-[11px] font-semibold text-[var(--on-accent)]">
                  {user ? user.full_name.charAt(0).toUpperCase() : "G"}
                </span>
                <span className="hidden sm:inline max-w-[110px] truncate">{user ? user.full_name : tCommon("guest")}</span>
              </button>

              {profileMenuOpen && (
                <div className="absolute end-0 mt-2 w-60 rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-2 shadow-[var(--shadow-overlay)] z-50 text-xs">
                  {user ? (
                    <>
                      <div className="px-2.5 py-2 border-b border-[var(--border)]">
                        <div className="font-semibold text-[var(--text-primary)] truncate">{user.full_name}</div>
                        <div className="text-[var(--text-secondary)] truncate">{user.email}</div>
                        {user.is_demo_account && <Badge variant="warning" className="mt-1">{tDisp("modeDemo")}</Badge>}
                      </div>
                      <Link
                        href="/dashboard/settings"
                        onClick={() => setProfileMenuOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-[6px] px-2.5 py-2 hover:bg-[var(--bg-subtle)]"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        {tDisp("settingsHousehold")}
                      </Link>
                      <button
                        type="button"
                        onClick={async () => {
                          signingOutRef.current = true;
                          setProfileMenuOpen(false);
                          await logout();
                          router.replace("/");
                        }}
                        className="flex w-full items-center gap-2 rounded-[6px] px-2.5 py-2 text-[var(--alert)] hover:bg-[var(--bg-subtle)]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {tDisp("signOut")}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="px-2.5 py-2 border-b border-[var(--border)]">
                        <div className="font-semibold text-[var(--text-primary)]">{tCommon("guestSessionTitle")}</div>
                        <div className="text-[var(--text-secondary)]">{tCommon("guestSessionSub")}</div>
                      </div>
                      <Link
                        href="/register"
                        onClick={() => setProfileMenuOpen(false)}
                        className="mt-1 flex items-center gap-2 rounded-[6px] px-2.5 py-2 font-semibold text-[var(--accent)] hover:bg-[var(--bg-subtle)]"
                      >
                        <Settings className="h-3.5 w-3.5" />
                        {tCommon("createAccountSave")}
                      </Link>
                      <Link
                        href={`/login?next=${encodeURIComponent(pathname)}`}
                        onClick={() => setProfileMenuOpen(false)}
                        className="flex items-center gap-2 rounded-[6px] px-2.5 py-2 hover:bg-[var(--bg-subtle)]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        {tCommon("signIn")}
                      </Link>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>
        </header>

        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] min-w-0 flex-1 px-4 py-6 sm:px-6 focus:outline-none">
          {isOffline && (
            <div
              role="status"
              className="mb-4 flex items-center gap-2 rounded-[10px] border border-[var(--warning)]/40 bg-[var(--aqi-moderate-bg)] px-3.5 py-2 text-xs font-medium text-[var(--warning)]"
            >
              <WifiOff className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{tCommon("offlineNotice")}</span>
            </div>
          )}
          {children}
        </main>
      </div>

      {/* Command Palette Modal with Saved Location Live Previews */}
      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 pt-20 px-4"
          role="dialog"
          aria-modal="true"
          aria-label={tDisp("quickJump")}
        >
          <div className="w-full max-w-lg rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-3 shadow-[var(--shadow-overlay)]">
            <div className="flex items-center gap-2 border-b border-[var(--border)] pb-2.5">
              <Search className="h-4 w-4 text-[var(--text-secondary)]" />
              <input
                autoFocus
                value={cmdQuery}
                onChange={(e) => setCmdQuery(e.target.value)}
                placeholder={tDisp("quickJump")}
                className="w-full bg-transparent text-sm focus:outline-none"
              />
              <Button size="sm" variant="ghost" onClick={() => setCmdOpen(false)}>
                Esc
              </Button>
            </div>
            <ul className="mt-2 max-h-80 overflow-y-auto space-y-0.5">
              {savedLocations.length > 0 && (
                <>
                  <li className="px-3 pt-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    {activeLocation.city}
                    {activeAqiPreview !== null ? ` · AQI ${activeAqiPreview}` : ""}
                  </li>
                  {savedLocations.map((loc, idx) => (
                    <li key={`${loc.name}-${idx}`}>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveLocation(loc);
                          setCmdOpen(false);
                        }}
                        className="flex w-full items-center justify-between rounded-[8px] px-3 py-2 text-start text-sm hover:bg-[var(--bg-subtle)]"
                      >
                        <span className="flex items-center gap-2.5">
                          <MapPin className="h-4 w-4 text-[var(--accent)]" />
                          <span>{loc.city}, {loc.country_code}</span>
                        </span>
                        <span className="text-xs text-[var(--text-secondary)]">
                          {loc.name === activeLocation.name && activeAqiPreview !== null
                            ? `AQI ${activeAqiPreview}`
                            : loc.timezone}
                        </span>
                      </button>
                    </li>
                  ))}
                </>
              )}
              <li className="px-3 pt-2 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                {tDisp("menuLabel")}
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    const nextTheme: ThemeChoice = preferences.theme === "dark" ? "light" : "dark";
                    setTheme(nextTheme);
                    setCmdOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-start text-sm hover:bg-[var(--bg-subtle)]"
                >
                  <Activity className="h-4 w-4 text-[var(--accent)]" />
                  <span>{tDisp("themeTitle")}: {preferences.theme === "dark" ? tDisp("themeLight") : tDisp("themeDark")}</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => {
                    setDemoMode(!preferences.demo_mode_enabled);
                    setCmdOpen(false);
                  }}
                  className="flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-start text-sm hover:bg-[var(--bg-subtle)]"
                >
                  <Compass className="h-4 w-4 text-[var(--warning)]" />
                  <span>{tDisp("dataModeTitle")}: {preferences.demo_mode_enabled ? tDisp("modeLive") : tDisp("modeDemo")}</span>
                </button>
              </li>
              {filteredCmdItems.map((item) => {
                const Icon = item.icon;
                return (
                  <li key={item.href}>
                    <button
                      type="button"
                      onClick={() => {
                        setCmdOpen(false);
                        setCmdQuery("");
                        router.push(item.href);
                      }}
                      className="flex w-full items-center gap-3 rounded-[8px] px-3 py-2 text-start text-sm hover:bg-[var(--bg-subtle)]"
                    >
                      <Icon className="h-4 w-4 text-[var(--accent)]" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      {shortcutsOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 px-4"
          role="dialog"
          aria-modal="true"
          aria-label={tDisp("keyboardShortcuts")}
        >
          <div className="w-full max-w-md rounded-[14px] border border-[var(--border-strong)] bg-[var(--bg-overlay)] p-5 shadow-[var(--shadow-overlay)] space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div className="flex items-center gap-2 font-semibold text-sm">
                <Keyboard className="h-4 w-4 text-[var(--accent)]" />
                <span>{tDisp("keyboardShortcuts")}</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setShortcutsOpen(false)}>
                {tCommon("close")}
              </Button>
            </div>
            <dl className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">{tDisp("quickJump")}</dt>
                <dd className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-page)] px-2 py-0.5 font-mono">
                  Cmd / Ctrl + K
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">{tDisp("keyboardShortcuts")}</dt>
                <dd className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-page)] px-2 py-0.5 font-mono">
                  ?
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-[var(--text-secondary)]">{tCommon("close")}</dt>
                <dd className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-page)] px-2 py-0.5 font-mono">
                  Esc
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
