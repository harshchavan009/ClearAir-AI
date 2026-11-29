"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Image from "next/image";
import Link from "next/link";
import { Film, Image as ImageIcon, Info, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";
import { useApp } from "@/components/providers";
import { getAqiAtmosphereBand, type AqiAtmosphereBand } from "@/lib/labels";
import mediaManifest from "@/lib/media-manifest.json";

const VolumetricParticlesCanvas = dynamic(
  () => import("@/components/atmosphere/VolumetricParticlesCanvas"),
  { ssr: false }
);

interface AtmosphereBackgroundProps {
  variant?: "hero" | "section" | "public" | "shell";
  bandOverride?: AqiAtmosphereBand;
  pm25Override?: number | null;
  windSpeedOverride?: number | null;
  windDirOverride?: number | null;
  showCaption?: boolean;
  className?: string;
}

const BAND_VIDEO_KEY: Record<AqiAtmosphereBand, "bg-good" | "bg-moderate" | "bg-poor" | "bg-severe"> = {
  good: "bg-good",
  moderate: "bg-moderate",
  poor: "bg-poor",
  severe: "bg-severe",
};

const HERO_SCRIM_LIGHT =
  "linear-gradient(120deg, rgba(16,20,26,0.78) 0%, rgba(22,28,35,0.60) 55%, rgba(16,20,26,0.74) 100%)";

const HERO_SCRIM_DARK =
  "linear-gradient(120deg, rgba(10,13,17,0.84) 0%, rgba(16,20,26,0.64) 55%, rgba(10,13,17,0.80) 100%)";

const BAND_LIGHT_SCRIM: Record<AqiAtmosphereBand, string> = {
  good: "linear-gradient(180deg, rgba(233,230,223,0.78) 0%, rgba(233,230,223,0.68) 210px, rgba(18,24,32,0.46) 320px, rgba(14,18,24,0.56) 100%)",
  moderate: "linear-gradient(180deg, rgba(233,230,223,0.78) 0%, rgba(233,230,223,0.68) 210px, rgba(24,23,20,0.46) 320px, rgba(16,15,14,0.56) 100%)",
  poor: "linear-gradient(180deg, rgba(233,230,223,0.80) 0%, rgba(233,230,223,0.70) 210px, rgba(26,20,17,0.48) 320px, rgba(18,14,13,0.58) 100%)",
  severe: "linear-gradient(180deg, rgba(233,230,223,0.80) 0%, rgba(233,230,223,0.70) 210px, rgba(28,18,18,0.50) 320px, rgba(18,13,14,0.58) 100%)",
};

const BAND_DARK_SCRIM: Record<AqiAtmosphereBand, string> = {
  good: "linear-gradient(125deg, rgba(14,17,20,0.82) 0%, rgba(18,24,30,0.70) 55%, rgba(14,17,20,0.80) 100%)",
  moderate: "linear-gradient(125deg, rgba(14,17,20,0.83) 0%, rgba(22,22,20,0.72) 55%, rgba(14,17,20,0.82) 100%)",
  poor: "linear-gradient(125deg, rgba(14,17,20,0.84) 0%, rgba(24,20,18,0.72) 55%, rgba(14,17,20,0.82) 100%)",
  severe: "linear-gradient(125deg, rgba(14,17,20,0.85) 0%, rgba(25,18,18,0.74) 55%, rgba(14,17,20,0.84) 100%)",
};

export function AtmosphereBackground({
  variant = "hero",
  bandOverride,
  pm25Override,
  windSpeedOverride,
  windDirOverride,
  showCaption = true,
  className = "",
}: AtmosphereBackgroundProps) {
  const { envBundle, preferences, backgroundMode, setBackgroundMode, a11y } = useApp();
  const tCommon = useTranslations("common");
  const tDisp = useTranslations("display");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [inView, setInView] = useState(true);
  const [tabVisible, setTabVisible] = useState(true);
  const [isDark, setIsDark] = useState(false);
  const [sysReducedMotion, setSysReducedMotion] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const [isMobile, setIsMobile] = useState(false);
  const [idleReady, setIdleReady] = useState(false);
  const [captionExpanded, setCaptionExpanded] = useState(false);
  const [videosMap, setVideosMap] = useState<Record<string, boolean>>({});
  const [localVideosMap, setLocalVideosMap] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let active = true;
    fetch("/api/media-available")
      .then((res) => (res.ok ? res.json() : null))
      .then((payload) => {
        if (active && payload?.videos && typeof payload.videos === "object") {
          setVideosMap(payload.videos);
        }
        if (active && payload?.local && typeof payload.local === "object") {
          setLocalVideosMap(payload.local);
        }
      })
      .catch(() => {
        // Still poster fallback remains active without console noise
      });
    return () => {
      active = false;
    };
  }, []);

  const cur = envBundle?.current;
  const activeBlock =
    preferences.aqi_standard === "cpcb_india"
      ? cur?.indices?.cpcb_official?.eligible
        ? cur.indices.cpcb_official
        : cur?.indices?.cpcb_indicative
      : cur?.indices?.us_epa;

  const band: AqiAtmosphereBand =
    bandOverride ?? getAqiAtmosphereBand(activeBlock?.aqi ?? null, preferences.aqi_standard);

  const pm25Val = pm25Override ?? cur?.pollutants?.pm25?.value ?? 42;
  const windSpeedVal = windSpeedOverride ?? cur?.weather?.wind_speed_kmh ?? 8;
  const windDirVal = windDirOverride ?? cur?.weather?.wind_direction_deg ?? 270;

  const mediaEntry = mediaManifest[BAND_VIDEO_KEY[band]];

  useEffect(() => {
    const rmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const navConn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    const syncEnv = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
      setSysReducedMotion(rmQuery.matches);
      setSaveData(Boolean(navConn?.saveData));
      setIsMobile(window.innerWidth < 768);
    };
    const rafId = window.requestAnimationFrame(syncEnv);

    const onResize = () => setIsMobile(window.innerWidth < 768);
    const onRm = (e: MediaQueryListEvent) => setSysReducedMotion(e.matches);
    const onVis = () => setTabVisible(document.visibilityState === "visible");
    window.addEventListener("resize", onResize);
    rmQuery.addEventListener("change", onRm);
    document.addEventListener("visibilitychange", onVis);

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    // Defer video/WebGL mount until browser idle so LCP paints crisp poster immediately
    const idleTimer = window.setTimeout(() => setIdleReady(true), variant === "shell" ? 900 : 650);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(idleTimer);
      window.removeEventListener("resize", onResize);
      rmQuery.removeEventListener("change", onRm);
      document.removeEventListener("visibilitychange", onVis);
      observer.disconnect();
    };
  }, [variant]);

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]) setInView(entries[0].isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const motionDisabled = a11y.reduceMotion || sysReducedMotion || saveData;
  const bandKey = BAND_VIDEO_KEY[band];
  const hasCdnVideo = Boolean((mediaEntry as { cdnMp4?: string }).cdnMp4);
  const hasLocalVideo = Boolean(localVideosMap[bandKey]);
  const hasBandVideo = Boolean(videosMap[bandKey] ?? hasCdnVideo);
  const allowVideo =
    hasBandVideo &&
    backgroundMode === "video" &&
    !motionDisabled &&
    idleReady &&
    (!isMobile || variant === "hero");
  const allowParticles = backgroundMode !== "off" && !motionDisabled && idleReady && !isMobile;
  const paused = !inView || !tabVisible || motionDisabled;

  useEffect(() => {
    if (allowVideo && videoRef.current && !paused) {
      videoRef.current.play().catch(() => {});
    } else if (videoRef.current && paused) {
      videoRef.current.pause();
    }
  }, [allowVideo, paused, bandKey]);

  const particleCount = useMemo(() => {
    if (isMobile) return 2200;
    if (variant === "shell") return 3200;
    const densityBoost = Math.min(8000, Math.round((pm25Val || 40) * 35));
    return Math.min(14000, 4500 + densityBoost);
  }, [isMobile, variant, pm25Val]);

  const scrimStyle =
    variant === "hero"
      ? isDark
        ? HERO_SCRIM_DARK
        : HERO_SCRIM_LIGHT
      : isDark
        ? BAND_DARK_SCRIM[band]
        : BAND_LIGHT_SCRIM[band];

  return (
    <div
      ref={rootRef}
      className={`pointer-events-none absolute inset-0 overflow-hidden select-none ${className}`}
      aria-hidden={!showCaption ? "true" : undefined}
    >
      {/* Layer 1: Poster still + smooth 800ms AQI-band looping silent stock video */}
      {backgroundMode !== "off" && (
        <div
          className={`absolute inset-0 transition-opacity duration-700 ${
            variant === "shell" ? "opacity-90 scale-102" : "opacity-100"
          } ${!isDark ? "brightness-[0.60] contrast-[1.18] saturate-[1.08]" : ""}`}
        >
          {/* Poster always renders instantaneously as clean crisp backdrop */}
          <Image
            src={mediaEntry.poster}
            alt=""
            fill
            priority={variant === "hero"}
            sizes="100vw"
            aria-hidden="true"
            className="object-cover transition-opacity duration-700"
          />

          {allowVideo && (
            <video
              ref={videoRef}
              key={mediaEntry.slug}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              poster={mediaEntry.poster}
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover opacity-95 transition-opacity duration-700"
            >
              {hasLocalVideo && <source src={mediaEntry.webm} type="video/webm" />}
              {hasLocalVideo && <source src={mediaEntry.mp4} type="video/mp4" />}
              {(mediaEntry as { cdnMp4?: string }).cdnMp4 && (
                <source src={(mediaEntry as { cdnMp4?: string }).cdnMp4} type="video/mp4" />
              )}
            </video>
          )}
        </div>
      )}

      {/* Layer 2: WCAG AA adaptive light-first / dark-parity atmospheric scrim */}
      <div
        className="absolute inset-0 transition-all duration-700"
        style={{
          backgroundImage: scrimStyle,
          opacity: variant === "shell" ? 0.92 : 1,
        }}
      />

      {/* Layer 3: True volumetric 3D particle system (disabled cleanly when Background Off / mobile / hidden) */}
      {allowParticles && (
        <div className="absolute inset-0">
          <VolumetricParticlesCanvas
            count={particleCount}
            pm25={pm25Val}
            windSpeedKmh={windSpeedVal}
            windDirDeg={windDirVal}
            aqiBand={band}
            isDark={isDark}
            paused={paused}
            intensity={variant === "shell" ? "ambient" : "full"}
          />
        </div>
      )}

      {/* Layer 4: Subtle grain overlay (< 4% opacity) + soft bottom transition into Soft Paper */}
      <div className="atmosphere-grain absolute inset-0" />
      {variant === "hero" && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-b from-transparent to-[var(--bg-page)]" />
      )}

      {/* Truthful stock media caption & mode switch */}
      {showCaption && variant !== "shell" && (
        <div className="pointer-events-auto absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-1.5 rounded-[8px] border border-[var(--border-neutral)] bg-[var(--surface-base)]/92 px-2.5 py-1 text-[11px] text-[var(--text-secondary)] shadow-xs backdrop-blur-xs">
          <button
            type="button"
            onClick={() => setCaptionExpanded((v) => !v)}
            className="inline-flex items-center gap-1 font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
            aria-label={tCommon("verifiedTag")}
          >
            <Info className="h-3 w-3 text-[var(--accent)]" aria-hidden="true" />
            <span>
              {backgroundMode === "off"
                ? tCommon("bgMuted")
                : captionExpanded
                  ? mediaEntry.alt
                  : tCommon("stockCaptionShort")}
            </span>
          </button>

          {captionExpanded && (
            <>
              <span className="text-[var(--border-strong)]">|</span>
              <div className="flex items-center gap-1" role="group" aria-label={tDisp("backgroundTitle")}>
                {(["video", "still", "off"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setBackgroundMode(mode)}
                    className={`inline-flex items-center gap-1 rounded-[5px] px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                      backgroundMode === mode
                        ? "bg-[var(--accent)] text-[var(--on-accent)]"
                        : "bg-[var(--surface-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    }`}
                  >
                    {mode === "video" ? <Film className="h-2.5 w-2.5" /> : mode === "still" ? <ImageIcon className="h-2.5 w-2.5" /> : <Sparkles className="h-2.5 w-2.5" />}
                    {mode === "video" ? tDisp("bgVideo") : mode === "still" ? tDisp("bgStill") : tDisp("bgOff")}
                  </button>
                ))}
              </div>
              <Link href="/credits" className="text-[var(--accent)] underline">
                {tCommon("sourceLink")}
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
