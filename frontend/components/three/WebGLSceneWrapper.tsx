"use client";

import React, { useEffect, useRef, useState } from "react";
import { Eye, Layers, Sparkles } from "lucide-react";
import { useTranslations } from "next-intl";

interface WebGLSceneWrapperProps {
  title: string;
  caption: string;
  textEquivalent: string;
  legendItems?: Array<{ color: string; label: string }>;
  fallbackSvg: React.ReactNode;
  heightClass?: string;
  renderScene: (opts: { paused: boolean; isDark: boolean }) => React.ReactNode;
}

function checkWebGLSupport(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(window.WebGLRenderingContext && (canvas.getContext("webgl2") || canvas.getContext("webgl")));
  } catch {
    return false;
  }
}

export function WebGLSceneWrapper({
  title,
  caption,
  textEquivalent,
  legendItems = [],
  fallbackSvg,
  heightClass = "h-[280px]",
  renderScene,
}: WebGLSceneWrapperProps) {
  const tCommon = useTranslations("common");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [tabVisible, setTabVisible] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const [webglAvailable, setWebglAvailable] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [showTextEquiv, setShowTextEquiv] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [idleReady, setIdleReady] = useState(false);

  useEffect(() => {
    const rmQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const navConn = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;

    const syncEnv = () => {
      setReducedMotion(rmQuery.matches);
      setSaveData(Boolean(navConn?.saveData));
      setWebglAvailable(checkWebGLSupport());
      setIsDark(document.documentElement.classList.contains("dark"));
      setMounted(true);
      setIdleReady(true);
    };

    const rafId = window.requestAnimationFrame(syncEnv);

    const onRmChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    rmQuery.addEventListener("change", onRmChange);

    const onVisibility = () => setTabVisible(document.visibilityState === "visible");
    document.addEventListener("visibilitychange", onVisibility);

    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });

    return () => {
      window.cancelAnimationFrame(rafId);
      rmQuery.removeEventListener("change", onRmChange);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const el = containerRef.current;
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

  const canRender3D = mounted && webglAvailable && !reducedMotion && !saveData;
  const paused = !inView || !tabVisible;

  return (
    <div ref={containerRef} className="overflow-hidden rounded-[12px] border border-[var(--border-strong)] bg-[var(--surface-raised)]">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-neutral)] px-3.5 py-2 text-xs">
        <div className="flex items-center gap-2 font-medium text-[var(--text-primary)]">
          <Layers className="h-3.5 w-3.5 text-[var(--brand-teal)]" aria-hidden="true" />
          <span>{title}</span>
          {!canRender3D && mounted && (
            <span className="rounded-[4px] border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
              {tCommon("view2D")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowTextEquiv((s) => !s)}
          className="inline-flex items-center gap-1 rounded-[6px] border border-[var(--border)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
        >
          <Eye className="h-3 w-3" aria-hidden="true" />
          <span>{showTextEquiv ? tCommon("hideSummary") : tCommon("textSummary")}</span>
        </button>
      </div>

      <div className={`relative w-full overflow-hidden ${heightClass}`} aria-hidden={canRender3D && !showTextEquiv}>
        {canRender3D && inView && idleReady ? (
          renderScene({ paused, isDark })
        ) : (
          <div className="h-full w-full flex items-center justify-center bg-[var(--surface-subtle)] p-4">
            {fallbackSvg}
          </div>
        )}
      </div>

      {showTextEquiv && (
        <div className="border-t border-[var(--border-neutral)] bg-[var(--surface-subtle)] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--text-primary)]">
          {textEquivalent}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-neutral)] bg-[var(--surface-base)] px-3.5 py-2 text-[11px] text-[var(--text-secondary)]">
        <span className="flex items-center gap-1.5">
          <Sparkles className="h-3 w-3 text-[var(--brand-teal)]" aria-hidden="true" />
          {caption}
        </span>
        {legendItems.length > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            {legendItems.map((it) => (
              <span key={it.label} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-[2px]" style={{ backgroundColor: it.color }} />
                {it.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
