"use client";

import React from "react";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";
import { WebGLSceneWrapper } from "@/components/three/WebGLSceneWrapper";

const RoomVolumeCanvas = dynamic(
  () => import("@/components/three/RoomVolumeCanvas"),
  {
    ssr: false,
    loading: () => <div className="h-full w-full animate-pulse bg-[var(--bg-subtle)]" />,
  }
);

export function RoomVolume3D({
  roomName,
  roomKey = "bedroom",
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  purifierCadrCfm,
  ventilationType = "natural_windows",
  hasExhaust = false,
  smokePresent = false,
}: {
  roomName: string;
  roomKey?: string;
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  purifierCadrCfm: number;
  ventilationType?: string;
  hasExhaust?: boolean;
  smokePresent?: boolean;
}) {
  const tScenes = useTranslations("scenes");
  const volumeCuft = Math.max(100, areaSqft * ceilingHeightFt);
  const ach = hasPurifier && purifierCadrCfm > 0 ? (purifierCadrCfm * 60) / volumeCuft : 0;

  return (
    <WebGLSceneWrapper
      title={tScenes("roomVolumeTitle", { room: roomName })}
      caption={`${Math.round(volumeCuft)} cu ft · ${hasPurifier && purifierCadrCfm > 0 ? `${ach.toFixed(1)} ACH` : "No purifier recorded"} · Drag to orbit 3D room`}
      textEquivalent={`${roomName}: ${Math.round(volumeCuft)} cu ft, ${hasPurifier ? `${purifierCadrCfm} CFM (${ach.toFixed(1)} ACH)` : "No purifier recorded"}`}
      legendItems={[
        { color: "#1F5F8B", label: tScenes("filteredLoop") },
        { color: "#B7791F", label: tScenes("unfilteredAir") },
      ]}
      heightClass="h-[340px] sm:h-[380px]"
      fallbackSvg={
        <svg viewBox="0 0 360 190" className="h-full w-full" role="img" aria-label={tScenes("roomVolumeTitle", { room: roomName })}>
          {/* Isometric cutaway bedroom fallback diagram */}
          <polygon points="70,130 180,170 290,130 180,92" fill="var(--bg-subtle)" stroke="var(--border-strong)" strokeWidth="1.5" />
          <polygon points="70,130 180,92 180,26 70,64" fill="var(--bg-surface)" stroke="var(--border-strong)" strokeWidth="1.5" />
          <polygon points="180,92 290,130 290,64 180,26" fill="var(--bg-raised)" stroke="var(--border-strong)" strokeWidth="1.5" />
          {/* Bed silhouette */}
          <polygon points="122,126 178,106 218,120 162,140" fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth="1.2" />
          {/* Window */}
          <polygon points="212,50 258,66 258,94 212,78" fill="#9CC3E4" fillOpacity="0.45" stroke="var(--accent)" strokeWidth="1.2" />
          <text x="180" y="160" textAnchor="middle" fontSize="11" fontWeight="600" fill="var(--text-primary)">
            {areaSqft} sq ft × {ceilingHeightFt} ft ({Math.round(volumeCuft)} cu ft) · {hasPurifier ? `${ach.toFixed(1)} ACH` : "HEPA CADR"}
          </text>
        </svg>
      }
      renderScene={({ paused, isDark }) => (
        <RoomVolumeCanvas
          roomKey={roomKey}
          areaSqft={areaSqft}
          ceilingHeightFt={ceilingHeightFt}
          hasPurifier={hasPurifier}
          ach={ach}
          isDark={isDark}
          paused={paused}
          ventilationType={ventilationType}
          hasExhaust={hasExhaust}
          smokePresent={smokePresent}
        />
      )}
    />
  );
}
