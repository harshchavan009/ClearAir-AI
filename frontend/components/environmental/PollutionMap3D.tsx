"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Info, Layers, Map as MapIcon, MapPin, Mountain, Satellite, Tag, X } from "lucide-react";
import { useTranslations } from "next-intl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Badge } from "@/components/ui/primitives";
import { useApp } from "@/components/providers";
import { formatLocalTime } from "@/lib/utils";
import type { MonitoringStationItem } from "@/lib/types";

type MetricKey = "pm25_ugm3" | "pm10_ugm3" | "no2_ugm3" | "cpcb_indicative_aqi";
type MapLayerKey = "streets" | "satellite" | "terrain" | "minimal";

const LAYER_META: Array<{
  key: MapLayerKey;
  label: string;
  sub: string;
  attribution: string;
}> = [
  { key: "streets", label: "Default", sub: "Streets & parks", attribution: "OpenStreetMap contributors" },
  { key: "satellite", label: "Satellite", sub: "Aerial imagery", attribution: "Esri World Imagery" },
  { key: "terrain", label: "Terrain", sub: "Elevation contours", attribution: "OpenTopoMap (CC-BY-SA)" },
  { key: "minimal", label: "Clean", sub: "Muted vector base", attribution: "CARTO / OpenStreetMap" },
];

function buildRasterStyle(layer: MapLayerKey, showLabels: boolean) {
  if (layer === "streets") {
    return {
      version: 8 as const,
      sources: {
        osm: {
          type: "raster" as const,
          tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: "&copy; OpenStreetMap contributors",
        },
      },
      layers: [{ id: "osm-streets", type: "raster" as const, source: "osm", minzoom: 0, maxzoom: 19 }],
    };
  }
  if (layer === "terrain") {
    return {
      version: 8 as const,
      sources: {
        topo: {
          type: "raster" as const,
          tiles: ["https://tile.opentopomap.org/{z}/{x}/{y}.png"],
          tileSize: 256,
          attribution: "&copy; OpenTopoMap (CC-BY-SA)",
        },
      },
      layers: [{ id: "opentopo-terrain", type: "raster" as const, source: "topo", minzoom: 0, maxzoom: 17 }],
    };
  }
  // Satellite with optional Google-Maps-style place labels overlay
  const sources: Record<string, { type: "raster"; tiles: string[]; tileSize: number; attribution?: string }> = {
    esri: {
      type: "raster",
      tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
      tileSize: 256,
      attribution: "Tiles &copy; Esri",
    },
  };
  const layers: Array<{ id: string; type: "raster"; source: string; minzoom: number; maxzoom: number }> = [
    { id: "esri-satellite", type: "raster", source: "esri", minzoom: 0, maxzoom: 19 },
  ];
  if (showLabels) {
    sources.labels = {
      type: "raster",
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
    };
    layers.push({ id: "esri-labels", type: "raster", source: "labels", minzoom: 0, maxzoom: 19 });
  }
  return { version: 8 as const, sources, layers };
}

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

function LayerIcon({ layer }: { layer: MapLayerKey }) {
  if (layer === "satellite") return <Satellite className="h-4 w-4" aria-hidden="true" />;
  if (layer === "terrain") return <Mountain className="h-4 w-4" aria-hidden="true" />;
  if (layer === "minimal") return <Compass className="h-4 w-4" aria-hidden="true" />;
  return <MapIcon className="h-4 w-4" aria-hidden="true" />;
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
  const viewRef = useRef<{ center: [number, number]; zoom: number; bearing: number }>({
    center: [longitude, latitude],
    zoom: 11.4,
    bearing: 0,
  });
  const prevCoordsRef = useRef<string>(`${latitude.toFixed(3)},${longitude.toFixed(3)}`);

  const [metric, setMetric] = useState<MetricKey>("pm25_ugm3");
  const [providerFilter, setProviderFilter] = useState<string>("all");
  const [selectedStation, setSelectedStation] = useState<MonitoringStationItem | null>(null);
  const [mapLayer, setMapLayer] = useState<MapLayerKey>("streets");
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [pitch3D, setPitch3D] = useState<boolean>(false);
  const [layersOpen, setLayersOpen] = useState<boolean>(false);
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

  // Reset stored map center when the user switches city
  useEffect(() => {
    const key = `${latitude.toFixed(3)},${longitude.toFixed(3)}`;
    if (prevCoordsRef.current !== key) {
      prevCoordsRef.current = key;
      viewRef.current = { center: [longitude, latitude], zoom: 11.4, bearing: pitch3D ? -12 : 0 };
    }
  }, [latitude, longitude, pitch3D]);

  useEffect(() => {
    if (!webglOk || !containerRef.current) return;
    let cancelled = false;

    async function initMap() {
      const mod = await import("maplibre-gl");
      const maplibregl = "Map" in mod ? mod : (mod as unknown as { default: typeof mod }).default;
      if (cancelled || !containerRef.current) return;

      if (typeof maplibregl.setWorkerUrl === "function") {
        maplibregl.setWorkerUrl("/maplibre-gl-worker.mjs");
      }

      if (mapRef.current) {
        const existing = mapRef.current as {
          getCenter?: () => { lng: number; lat: number };
          getZoom?: () => number;
          getBearing?: () => number;
          remove: () => void;
        };
        if (typeof existing.getCenter === "function") {
          const c = existing.getCenter();
          viewRef.current = {
            center: [c.lng, c.lat],
            zoom: typeof existing.getZoom === "function" ? existing.getZoom() : 11.4,
            bearing: typeof existing.getBearing === "function" ? existing.getBearing() : 0,
          };
        }
        existing.remove();
        mapRef.current = null;
      }

      const style =
        mapLayer === "minimal"
          ? isDark
            ? "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json"
            : "https://basemaps.cartocdn.com/gl/voyager-gl-style/style.json"
          : buildRasterStyle(mapLayer, showLabels);

      const map = new maplibregl.Map({
        container: containerRef.current,
        style,
        center: viewRef.current.center,
        zoom: viewRef.current.zoom,
        pitch: pitch3D ? 48 : 0,
        bearing: pitch3D ? viewRef.current.bearing || -12 : 0,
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
        new maplibregl.Marker({ color: mapLayer === "satellite" ? "#2F80ED" : isDark ? "#6FA8D6" : "#1F5F8B" })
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
  }, [latitude, longitude, filteredStations, metric, mapLayer, showLabels, pitch3D, isDark, webglOk]);

  const activeLayerMeta = LAYER_META.find((l) => l.key === mapLayer) || LAYER_META[0];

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
        <div className="relative overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-subtle)]">
          <div
            ref={containerRef}
            className="h-[420px] sm:h-[460px] w-full"
            aria-label={tAq("mapTitle")}
          />

          {/* Google-Maps-Style Floating Layers Control */}
          <div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-2">
            {layersOpen && (
              <div
                role="dialog"
                aria-label="Map layers"
                className="w-[264px] rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-overlay)]/95 p-3 shadow-lg backdrop-blur-sm space-y-3 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--text-primary)]">Map Type</span>
                  <button
                    type="button"
                    onClick={() => setLayersOpen(false)}
                    aria-label="Close layers menu"
                    className="rounded-[6px] p-1 text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]"
                  >
                    <X className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LAYER_META.map((item) => {
                    const active = mapLayer === item.key;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        onClick={() => setMapLayer(item.key)}
                        className={`flex items-center gap-2 rounded-[8px] border p-2 text-start transition-colors ${
                          active
                            ? "border-[var(--accent)] bg-[var(--accent-soft)]/70 text-[var(--accent)]"
                            : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
                        }`}
                      >
                        <LayerIcon layer={item.key} />
                        <span className="min-w-0 leading-tight">
                          <span className="block font-semibold truncate">{item.label}</span>
                          <span className="block text-[10px] text-[var(--text-secondary)] truncate">{item.sub}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="border-t border-[var(--border)] pt-2.5 space-y-1.5">
                  <div className="text-[11px] font-semibold text-[var(--text-secondary)] uppercase tracking-wide">
                    Map Details
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setShowLabels((v) => !v)}
                      disabled={mapLayer !== "satellite"}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-45 ${
                        showLabels && mapLayer === "satellite"
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Tag className="h-3 w-3" aria-hidden="true" />
                      <span>Labels</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPitch3D((v) => !v)}
                      className={`inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                        pitch3D
                          ? "border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]"
                          : "border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-secondary)]"
                      }`}
                    >
                      <Compass className="h-3 w-3" aria-hidden="true" />
                      <span>{pitch3D ? "3D View" : "2D View"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setLayersOpen((v) => !v)}
              aria-expanded={layersOpen}
              className="inline-flex items-center gap-2 rounded-[10px] border border-[var(--border-strong)] bg-[var(--bg-overlay)]/95 px-3 py-2 text-xs font-semibold text-[var(--text-primary)] shadow-md backdrop-blur-sm hover:bg-[var(--bg-surface)]"
            >
              <Layers className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
              <span>Layers</span>
              <span className="rounded-[4px] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                {activeLayerMeta.label}
              </span>
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-[12px] border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-4 w-4 text-[var(--accent)]" />
            <span>
              {locationLabel} ({latitude.toFixed(3)}, {longitude.toFixed(3)})
            </span>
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
        {activeLayerMeta.attribution} · MapLibre GL ({metric === "cpcb_indicative_aqi" ? "CPCB" : "µg/m³"})
      </p>
    </div>
  );
}
