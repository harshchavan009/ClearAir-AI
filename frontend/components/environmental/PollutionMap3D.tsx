"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Info, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Badge } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatLocalTime } from "@/lib/utils";
import type { MonitoringStationItem } from "@/lib/types";

type MetricKey = "pm25_ugm3" | "pm10_ugm3" | "no2_ugm3" | "cpcb_indicative_aqi";

function checkWebGLAvailable(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const c = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (c.getContext("webgl2") || c.getContext("webgl")));
  } catch {
    return false;
  }
}

function makeHexPolygon(lng: number, lat: number, radiusDeg = 0.0045): number[][] {
  const ring: number[][] = [];
  for (let i = 0; i <= 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    ring.push([lng + Math.cos(angle) * radiusDeg, lat + Math.sin(angle) * radiusDeg * 0.85]);
  }
  return ring;
}

function getColumnColor(val: number | null, metric: MetricKey): string {
  if (val === null) return "#69766F";
  if (metric === "cpcb_indicative_aqi") {
    if (val <= 100) return "#237A4B";
    if (val <= 200) return "#B7791F";
    if (val <= 300) return "#C85B1C";
    return "#B94740";
  }
  if (val <= 30) return "#237A4B";
  if (val <= 60) return "#B7791F";
  if (val <= 120) return "#C85B1C";
  return "#B94740";
}

export function PollutionMap3D({
  latitude,
  longitude,
  locationLabel,
  stations,
}: {
  latitude: number;
  longitude: number;
  locationLabel: string;
  stations: MonitoringStationItem[];
}) {
  const { preferences, localDigits } = useApp();
  const tCommon = useTranslations("common");
  const tEnums = useTranslations("enums");
  const tAq = useTranslations("airQuality");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<unknown>(null);

  const [metric, setMetric] = useState<MetricKey>("pm25_ugm3");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [selectedStation, setSelectedStation] = useState<MonitoringStationItem | null>(null);
  const [isDark, setIsDark] = useState(false);
  const [webglOk, setWebglOk] = useState(true);

  const providers = useMemo(() => {
    const uniq = new Set<string>(stations.map((s) => s.provider));
    return ["all", ...Array.from(uniq)];
  }, [stations]);

  const filteredStations = useMemo(
    () => (providerFilter === "all" ? stations : stations.filter((s) => s.provider === providerFilter)),
    [stations, providerFilter]
  );

  useEffect(() => {
    const raf = window.requestAnimationFrame(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
      setWebglOk(checkWebGLAvailable());
    });
    const obs = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      window.cancelAnimationFrame(raf);
      obs.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!webglOk || !containerRef.current) return;
    let cancelled = false;

    async function initMap() {
      const mod = await import("maplibre-gl");
      const maplibregl = ("Map" in mod ? mod : (mod as unknown as { default: typeof mod }).default);
      if (cancelled || !containerRef.current) return;

      if (typeof maplibregl.setWorkerUrl === "function") {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
      }

      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }

      const styleUrl = isDark
        ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
        : "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

      const map = new maplibregl.Map({
        container: containerRef.current,
        style: styleUrl,
        center: [longitude, latitude],
        zoom: 11.2,
        pitch: 48,
        bearing: -12,
        attributionControl: { compact: true },
      });

      map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");

      const features = filteredStations.map((st, idx) => {
        const raw = st[metric];
        const numeric = typeof raw === "number" ? raw : 0;
        const heightMeters = Math.max(120, Math.min(3400, numeric * (metric === "cpcb_indicative_aqi" ? 7.5 : 14)));
        return {
          type: "Feature" as const,
          properties: {
            idx,
            name: st.name,
            color: getColumnColor(typeof raw === "number" ? raw : null, metric),
            height: heightMeters,
          },
          geometry: {
            type: "Polygon" as const,
            coordinates: [makeHexPolygon(st.longitude, st.latitude)],
          },
        };
      });

      map.on("load", () => {
        if (cancelled) return;
        new maplibregl.Marker({ color: isDark ? "#6FA8D6" : "#1F5F8B" })
          .setLngLat([longitude, latitude])
          .addTo(map);

        if (features.length > 0) {
          map.addSource("clearair-stations", {
            type: "geojson",
            data: { type: "FeatureCollection", features },
          });

          map.addLayer({
            id: "clearair-station-columns",
            type: "fill-extrusion",
            source: "clearair-stations",
            paint: {
              "fill-extrusion-color": ["get", "color"],
              "fill-extrusion-height": ["get", "height"],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.88,
            },
          });

          map.on("click", "clearair-station-columns", (e: { features?: Array<{ properties?: { idx?: number } }> }) => {
            const idx = e.features?.[0]?.properties?.idx;
            if (typeof idx === "number" && filteredStations[idx]) {
              setSelectedStation(filteredStations[idx]);
            }
          });
        }
      });

      mapRef.current = map;
    }

    initMap();
    return () => {
      cancelled = true;
      if (mapRef.current) {
        (mapRef.current as { remove: () => void }).remove();
        mapRef.current = null;
      }
    };
  }, [latitude, longitude, filteredStations, metric, isDark, webglOk]);

  return (
    <div className="space-y-3">
      {/* Map Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-1.5">
          {([
            ["pm25_ugm3", "PM2.5"],
            ["pm10_ugm3", "PM10"],
            ["no2_ugm3", "NO₂"],
            ["cpcb_indicative_aqi", "CPCB"],
          ] as Array<[MetricKey, string]>).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setMetric(k)}
              className={`rounded-[6px] border px-2.5 py-1 font-medium transition-colors ${
                metric === k
                  ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
              }`}
            >
              {lbl}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {providers.map((prov) => (
            <button
              key={prov}
              type="button"
              onClick={() => setProviderFilter(prov)}
              className={`rounded-[6px] border px-2.5 py-1 font-medium text-[11px] ${
                providerFilter === prov
                  ? "border-[var(--accent)] bg-[var(--bg-subtle)] text-[var(--text-primary)]"
                  : "border-[var(--border)] text-[var(--text-secondary)]"
              }`}
            >
              {prov === "all"
                ? stations.length > 0
                  ? `${stations.length} ${tAq("stationsLabel")}`
                  : "Model grid only (0 station keys)"
                : prov}
            </button>
          ))}
        </div>
      </div>

      {webglOk ? (
        <div
          ref={containerRef}
          style={!isDark ? { filter: "sepia(14%) brightness(0.94) contrast(0.95)" } : undefined}
          className="h-[360px] w-full overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-subtle)]"
          aria-label={tAq("mapTitle")}
        />
      ) : (
        <div className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-4 w-4 text-[var(--accent)]" />
            <span>{locationLabel} ({latitude.toFixed(3)}, {longitude.toFixed(3)})</span>
          </div>
          <p className="text-xs text-[var(--text-secondary)]">{tCommon("view2D")}</p>
        </div>
      )}

      {stations.length === 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[10px] border border-[var(--border)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
          <div className="flex items-start gap-2.5">
            <Info className="h-4 w-4 shrink-0 text-[var(--accent)] mt-0.5" aria-hidden="true" />
            <div className="space-y-0.5">
              <div className="font-medium text-[var(--text-primary)]">{tAq("stationsEmptyTitle")}</div>
              <div>{tAq("stationsEmptyBody")}</div>
            </div>
          </div>
          <a href="/status" className="font-medium text-[var(--accent)] underline underline-offset-4">
            {tAq("connectProviderLink")}
          </a>
        </div>
      )}

      {filteredStations.length > 0 && (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 min-w-0">
          {filteredStations.slice(0, 6).map((st) => {
            const isSel = selectedStation?.external_station_id === st.external_station_id;
            return (
              <button
                key={st.external_station_id}
                type="button"
                onClick={() => setSelectedStation(st)}
                className={`min-w-0 w-full overflow-hidden rounded-[10px] border p-3 text-start text-xs transition-colors ${
                  isSel
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]/50"
                    : "border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-subtle)]"
                }`}
              >
                <div className="flex items-center justify-between gap-2 min-w-0">
                  <span className="font-semibold text-[var(--text-primary)] truncate min-w-0">{st.name}</span>
                  <Badge variant={st.data_kind === "demo_fixture" ? "warning" : "good"} className="shrink-0">
                    {st.data_kind === "demo_fixture" ? tEnums("demo_fixture") : tEnums("station_measurement")}
                  </Badge>
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1 font-mono text-[11px] text-[var(--text-secondary)] tabular-nums">
                  <span className="ltr-num">PM2.5 {st.pm25_ugm3 ?? tCommon("notAvailable")} µg/m³</span>
                  <span className="ltr-num">
                    {st.last_seen_at ? formatLocalTime(st.last_seen_at, preferences.language, localDigits) : st.provider}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-[var(--text-secondary)]">
        CARTO / OpenStreetMap MapLibre GL ({metric === "cpcb_indicative_aqi" ? "CPCB" : "µg/m³"})
      </p>
    </div>
  );
}
