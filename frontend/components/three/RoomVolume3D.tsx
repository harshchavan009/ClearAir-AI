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
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  purifierCadrCfm,
}: {
  roomName: string;
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  purifierCadrCfm: number;
}) {
  const tScenes = useTranslations("scenes");
  const volumeCuft = Math.max(100, areaSqft * ceilingHeightFt);
  const ach = hasPurifier && purifierCadrCfm > 0 ? (purifierCadrCfm * 60) / volumeCuft : 0;

  return (
    <WebGLSceneWrapper
      title={tScenes("roomVolumeTitle", { room: roomName })}
      caption={`${Math.round(volumeCuft)} cu ft · ${hasPurifier && purifierCadrCfm > 0 ? `${ach.toFixed(1)} ACH` : "No purifier recorded"}`}
      textEquivalent={`${roomName}: ${Math.round(volumeCuft)} cu ft, ${hasPurifier ? `${purifierCadrCfm} CFM (${ach.toFixed(1)} ACH)` : "No purifier recorded"}`}
      legendItems={[
        { color: "#1F5F8B", label: tScenes("filteredLoop") },
        { color: "#B7791F", label: tScenes("unfilteredAir") },
      ]}
      heightClass="h-[245px]"
      fallbackSvg={
        <svg viewBox="0 0 320 130" className="h-full w-full" role="img" aria-label={tScenes("roomVolumeTitle", { room: roomName })}>
          <rect x="45" y="22" width="230" height="86" rx="6" fill="none" stroke="var(--border-strong)" strokeWidth="2" />
          <text x="160" y="64" textAnchor="middle" fontSize="12" fill="var(--text-primary)">
            {areaSqft} sq ft × {ceilingHeightFt} ft ({Math.round(volumeCuft)} cu ft)
          </text>
          <text x="160" y="84" textAnchor="middle" fontSize="11" fill="var(--accent)">
            {hasPurifier ? `${ach.toFixed(1)} ACH` : "HEPA CADR"}
          </text>
        </svg>
      }
      renderScene={({ paused, isDark }) => (
        <RoomVolumeCanvas
          areaSqft={areaSqft}
          ceilingHeightFt={ceilingHeightFt}
          hasPurifier={hasPurifier}
          ach={ach}
          isDark={isDark}
          paused={paused}
        />
      )}
    />
  );
}
