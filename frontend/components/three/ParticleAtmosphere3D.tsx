"use client";

import React from "react";
import dynamic from "next/dynamic";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";
import type { AqiAtmosphereBand } from "@/lib/labels";

const ParticleAtmosphereCanvas = dynamic(
  () => import("@/components/three/ParticleAtmosphereCanvas"),
  { ssr: false }
);

export function ParticleAtmosphere3D({
  pm25,
  windSpeedKmh,
  windDirDeg,
  aqiBand,
}: {
  pm25: number | null | undefined;
  windSpeedKmh: number | null | undefined;
  windDirDeg: number | null | undefined;
  aqiBand: AqiAtmosphereBand;
}) {
  const safePm = typeof pm25 === "number" ? pm25 : 42;
  const safeWind = typeof windSpeedKmh === "number" ? windSpeedKmh : 8;
  const safeDir = typeof windDirDeg === "number" ? windDirDeg : 270;

  return (
    <WebGLSceneWrapper
      title="Atmospheric Particulate Dispersion"
      caption={`Driven by active PM2.5 (${pm25 ?? "N/A"} ug/m3) and wind (${windSpeedKmh ?? "N/A"} km/h)`}
      textEquivalent={`Real-time particle density reflects ${safePm} ug/m3 PM2.5 dispersing along a ${safeWind} km/h wind vector (${safeDir} deg).`}
      legendItems={[
        { color: "#24765C", label: "Low density" },
        { color: "#B87514", label: "Moderate" },
        { color: "#B24039", label: "High PM2.5" },
      ]}
      heightClass="h-[190px]"
      fallbackSvg={
        <svg viewBox="0 0 360 110" className="h-full w-full" role="img" aria-label="Atmospheric dispersion diagram">
          <rect x="0" y="0" width="360" height="110" rx="8" fill="none" />
          {[28, 72, 120, 168, 215, 265, 315].map((x, idx) => (
            <g key={x} opacity={Math.min(1, 0.35 + safePm / 180)}>
              <circle cx={x} cy={30 + (idx % 3) * 24} r={3 + (idx % 3)} fill="var(--brand-teal)" />
              <line x1={x} y1={30 + (idx % 3) * 24} x2={x + 18} y2={26 + (idx % 3) * 24} stroke="var(--border-strong)" strokeWidth="1.2" />
            </g>
          ))}
        </svg>
      }
      renderScene={({ paused, isDark }) => (
        <ParticleAtmosphereCanvas
          pm25={safePm}
          windSpeedKmh={safeWind}
          windDirDeg={safeDir}
          aqiBand={aqiBand}
          isDark={isDark}
          paused={paused}
        />
      )}
    />
  );
}
