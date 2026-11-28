"use client";

import React from "react";
import { Canvas } from "@react-three/fiber";
import { getScenePalette } from "@/lib/three-utils";

export interface ForecastRibbonBar {
  label: string;
  pm25: number;
  pm10: number;
  wind: number | null;
}

function bandColor(pm25: number): string {
  if (pm25 <= 30) return "#1D784F";
  if (pm25 <= 60) return "#D89026";
  if (pm25 <= 120) return "#C96A1B";
  return "#B94740";
}

export default function ForecastRibbonCanvas({
  bars,
  selectedIndex,
  onSelectIndex,
  isDark,
  paused,
}: {
  bars: ForecastRibbonBar[];
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  isDark: boolean;
  paused: boolean;
}) {
  const palette = getScenePalette(isDark, "moderate");
  const maxVal = Math.max(60, ...bars.map((b) => Math.max(b.pm25, b.pm10)));
  const count = bars.length;

  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 3.6, 8.8], fov: 38 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={0.85} />
      <directionalLight position={[5, 8, 5]} intensity={0.85} />

      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[11.2, 0.08, 3.4]} />
        <meshStandardMaterial color={palette.surface} roughness={0.95} />
      </mesh>

      {bars.map((bar, idx) => {
        const x = ((idx - (count - 1) / 2) / Math.max(1, count - 1)) * 9.2;
        const h25 = Math.max(0.18, (bar.pm25 / maxVal) * 2.9);
        const h10 = Math.max(0.18, (bar.pm10 / maxVal) * 2.9);
        const isSel = idx === selectedIndex;
        return (
          <group key={idx} position={[x, 0, 0]}>
            <mesh
              position={[0, h25 / 2, 0.48]}
              onPointerOver={() => onSelectIndex(idx)}
              onClick={() => onSelectIndex(idx)}
            >
              <boxGeometry args={[0.28, h25, 0.34]} />
              <meshStandardMaterial
                color={bandColor(bar.pm25)}
                emissive={isSel ? bandColor(bar.pm25) : "#000000"}
                emissiveIntensity={isSel ? 0.35 : 0}
                roughness={0.45}
              />
            </mesh>
            <mesh position={[0, h10 / 2, -0.48]}>
              <boxGeometry args={[0.24, h10, 0.28]} />
              <meshStandardMaterial color={palette.buildingEdge} roughness={0.65} transparent opacity={0.75} />
            </mesh>
          </group>
        );
      })}
    </Canvas>
  );
}
