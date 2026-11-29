"use client";

import React, { useState } from "react";
import { Compass, MapPin, RefreshCw, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { apiFetch } from "@/lib/api";
import { useApp } from "@/components/providers";
import { Button, Input } from "@/components/ui/primitives";
import type { SavedLocationItem } from "@/lib/types";

interface SearchResult {
  name: string;
  city: string;
  state_region: string | null;
  country: string;
  country_code: string;
  latitude: number;
  longitude: number;
  timezone: string;
  display_label: string;
  source: string;
}

export function LocationPicker({ onSelect }: { onSelect?: (loc: SavedLocationItem) => void }) {
  const { activeLocation, savedLocations, preferences, setActiveLocation, addSavedLocationLocally, user, refreshProfile } = useApp();
  const tCommon = useTranslations("common");
  const tDash = useTranslations("dashboard");

  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);
  const [openDropdown, setOpenDropdown] = useState(false);

  const runSearch = async () => {
    setSearching(true);
    setSearchError(false);
    setGeoStatus(null);
    const apiLang = preferences.language === "xx" ? "en" : preferences.language;
    try {
      const res = await apiFetch<{ results: SearchResult[] }>(
        `/api/air-quality/locations?q=${encodeURIComponent(query)}&lang=${encodeURIComponent(apiLang)}`
      );
      setResults(res.results || []);
      setOpenDropdown(true);
    } catch {
      setResults([]);
      setSearchError(true);
      setOpenDropdown(true);
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    await runSearch();
  };

  const chooseResult = async (item: SearchResult) => {
    const loc: SavedLocationItem = {
      name: item.display_label,
      city: item.city,
      state_region: item.state_region,
      country_code: item.country_code,
      latitude: item.latitude,
      longitude: item.longitude,
      timezone: item.timezone,
      is_default: true,
    };
    setActiveLocation(loc);
    setOpenDropdown(false);
    setQuery("");
    if (user) {
      try {
        await apiFetch("/api/locations", { method: "POST", body: JSON.stringify(loc) });
        await refreshProfile();
      } catch {
        // non-blocking save
      }
    } else {
      addSavedLocationLocally(loc);
    }
    onSelect?.(loc);
  };

  const handleGeolocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus(tCommon("notAvailable"));
      return;
    }
    setGeoStatus(tCommon("loading"));
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const loc: SavedLocationItem = {
          name: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
          city: `${pos.coords.latitude.toFixed(2)}, ${pos.coords.longitude.toFixed(2)}`,
          country_code: "GPS",
          latitude: Number(pos.coords.latitude.toFixed(4)),
          longitude: Number(pos.coords.longitude.toFixed(4)),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
        };
        setActiveLocation(loc);
        setGeoStatus(null);
        onSelect?.(loc);
      },
      () => {
        setGeoStatus(tCommon("notAvailable"));
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="relative space-y-2">
      <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tCommon("search")}
            aria-label={tCommon("search")}
            className="ps-9"
          />
        </div>
        <Button type="submit" loading={searching} variant="primary" size="md">
          {tCommon("search")}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="md"
          onClick={handleGeolocation}
          aria-label={tCommon("useGps")}
        >
          <Compass className="h-4 w-4" aria-hidden="true" />
          <span className="hidden sm:inline">{tCommon("useGps")}</span>
        </Button>
      </form>

      {geoStatus && <p className="text-xs text-[var(--text-secondary)]">{geoStatus}</p>}

      {openDropdown && (
        <div className="z-30 rounded-[12px] border border-[var(--border)] bg-[var(--bg-overlay)] p-2 shadow-[var(--shadow-overlay)]">
          <div className="flex items-center justify-between px-2 py-1 text-xs font-medium text-[var(--text-secondary)]">
            <span>{tDash("familyPlaces")}</span>
            <button
              type="button"
              onClick={() => setOpenDropdown(false)}
              className="text-xs underline hover:text-[var(--text-primary)]"
            >
              {tCommon("close")}
            </button>
          </div>
          {searchError ? (
            <div className="flex items-center justify-between px-2 py-2 text-xs text-[var(--alert)]">
              <span>{tCommon("offlineNotice")}</span>
              <Button size="sm" variant="outline" onClick={runSearch}>
                <RefreshCw className="h-3 w-3" />
                <span>{tCommon("retry")}</span>
              </Button>
            </div>
          ) : results.length === 0 ? (
            <p className="px-2 py-3 text-xs text-[var(--text-secondary)]">
              {tCommon("notAvailable")}
            </p>
          ) : (
            <ul className="max-h-56 overflow-y-auto divide-y divide-[var(--border)]">
              {results.map((r, i) => (
                <li key={`${r.latitude}-${r.longitude}-${i}`}>
                  <button
                    type="button"
                    onClick={() => chooseResult(r)}
                    className="flex w-full items-center justify-between px-2.5 py-2 text-start text-sm hover:bg-[var(--bg-subtle)] rounded-[6px]"
                  >
                    <span className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
                      <MapPin className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                      <span>{r.display_label}</span>
                    </span>
                    <span className="ltr-num font-mono text-xs text-[var(--text-secondary)] tabular-nums">
                      {r.latitude.toFixed(2)}, {r.longitude.toFixed(2)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {savedLocations.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <span className="text-xs text-[var(--text-secondary)]">{tDash("familyPlaces")}</span>
          {savedLocations.slice(0, 5).map((loc, idx) => {
            const active =
              Math.abs(loc.latitude - activeLocation.latitude) < 0.01 &&
              Math.abs(loc.longitude - activeLocation.longitude) < 0.01;
            return (
              <button
                key={loc.id || `${loc.name}-${idx}`}
                type="button"
                onClick={() => {
                  setActiveLocation(loc);
                  onSelect?.(loc);
                }}
                className={`rounded-[6px] border px-2.5 py-1 text-xs font-medium transition-colors ${
                  active
                    ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                    : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {loc.city}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
