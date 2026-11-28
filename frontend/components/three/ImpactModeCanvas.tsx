"use client";

import React from "react";
import { Canvas } from "@react-three/fiber";
import { getScenePalette } from "@/lib/three-utils";

export interface ModeColumnItem {
  label: string;
  kg: number;
  color: string;
}

export default function ImpactModeCanvas({
  items,
  isDark,
  paused,
}: {
  items: ModeColumnItem[];
  isDark: boolean;
  paused: boolean;
}) {
  const palette = getScenePalette(isDark, "good");
  const maxKg = Math.max(2, ...items.map((i) => i.kg));

  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 3.0, 6.2], fov: 36 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 7, 4]} intensity={0.85} />

      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[7.5, 0.08, 3.2]} />
        <meshStandardMaterial color={palette.surface} roughness={0.95} />
      </mesh>

      {items.map((it, idx) => {
        const x = (idx - (items.length - 1) / 2) * 1.45;
        const h = Math.max(0.22, (it.kg / maxKg) * 2.4);
        return (
          <mesh key={it.label} position={[x, h / 2, 0]}>
            <cylinderGeometry args={[0.38, 0.42, h, 20]} />
            <meshStandardMaterial color={it.color} roughness={0.42} />
          </mesh>
        );
      })}
    </Canvas>
  );
}
