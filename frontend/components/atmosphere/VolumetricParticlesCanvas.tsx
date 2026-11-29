"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { hashUnit } from "@/lib/three-utils";
import type { AqiAtmosphereBand } from "@/lib/labels";

function createSoftCircleTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.65)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const BAND_COLORS_LIGHT: Record<AqiAtmosphereBand, [string, string]> = {
  good: ["#4A5560", "#76828E"],
  moderate: ["#7C6A52", "#A48B68"],
  poor: ["#6A594C", "#9A7A5E"],
  severe: ["#564A47", "#8A6D63"],
};

const BAND_COLORS_DARK: Record<AqiAtmosphereBand, [string, string]> = {
  good: ["#6FA8D6", "#9FC8E8"],
  moderate: ["#E0A04A", "#F0BF78"],
  poor: ["#E38444", "#F2A872"],
  severe: ["#E0736B", "#F09B95"],
};

function ParticleCloud({
  count,
  pm25,
  windSpeedKmh,
  windDirDeg,
  aqiBand,
  isDark,
  paused,
  intensity,
}: {
  count: number;
  pm25: number;
  windSpeedKmh: number;
  windDirDeg: number;
  aqiBand: AqiAtmosphereBand;
  isDark: boolean;
  paused: boolean;
  intensity: "full" | "ambient";
}) {
  const pointsRef = useRef<THREE.Points | null>(null);
  const spriteTex = useMemo(() => createSoftCircleTexture(), []);

  const { positions, colors, speeds, phases } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const spd = new Float32Array(count);
    const phs = new Float32Array(count);

    const pair = isDark ? BAND_COLORS_DARK[aqiBand] : BAND_COLORS_LIGHT[aqiBand];
    const c1 = new THREE.Color(pair[0]);
    const c2 = new THREE.Color(pair[1]);

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      let px = (hashUnit(i, 11) - 0.5) * 24;
      const py = (hashUnit(i, 23) - 0.5) * 12;
      // Reduce density across the primary left-column text block for readability
      if (!isDark && px < -1.0 && hashUnit(i, 29) < 0.65) {
        px = Math.abs(px) + 1.0;
      }
      pos[i3] = px;
      pos[i3 + 1] = py;
      pos[i3 + 2] = (hashUnit(i, 37) - 0.5) * 14 - 2;
      spd[i] = 0.45 + hashUnit(i, 51) * 1.1;
      phs[i] = hashUnit(i, 67) * Math.PI * 2;

      const mix = hashUnit(i, 83);
      const mixed = c1.clone().lerp(c2, mix);
      col[i3] = mixed.r;
      col[i3 + 1] = mixed.g;
      col[i3 + 2] = mixed.b;
    }
    return { positions: pos, colors: col, speeds: spd, phases: phs };
  }, [count, aqiBand, isDark]);

  const rad = ((windDirDeg || 270) * Math.PI) / 180;
  const driftX = Math.cos(rad) * (0.28 + Math.min(25, windSpeedKmh || 8) * 0.045);
  const driftZ = Math.sin(rad) * (0.08 + Math.min(25, windSpeedKmh || 8) * 0.015);
  const opacityScale =
    intensity === "ambient"
      ? isDark
        ? 0.22
        : 0.14
      : isDark
        ? Math.min(0.62, Math.max(0.28, 0.24 + (pm25 || 35) * 0.0018))
        : Math.min(0.36, Math.max(0.16, 0.14 + (pm25 || 35) * 0.0011));
  const particleSize =
    intensity === "ambient"
      ? 0.072
      : (isDark ? 0.085 : 0.068) + Math.min(0.042, (pm25 || 35) * 0.00018);

  useFrame((state, delta) => {
    if (paused || !pointsRef.current) return;
    const geom = pointsRef.current.geometry;
    const posAttr = geom.getAttribute("position") as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;
    const t = state.clock.getElapsedTime();
    const dt = Math.min(delta, 0.05);

    for (let i = 0; i < count; i += 1) {
      const i3 = i * 3;
      const spd = speeds[i];
      let x = arr[i3] + driftX * spd * dt;
      let y = arr[i3 + 1] + Math.sin(t * 0.45 + phases[i]) * 0.004;
      let z = arr[i3 + 2] + driftZ * spd * dt;

      if (x > 12) x = -12;
      if (x < -12) x = 12;
      if (y > 6) y = -6;
      if (y < -6) y = 6;
      if (z > 5) z = -9;
      if (z < -9) z = 5;

      arr[i3] = x;
      arr[i3 + 1] = y;
      arr[i3 + 2] = z;
    }
    posAttr.needsUpdate = true;
    pointsRef.current.rotation.y = Math.sin(t * 0.08) * 0.04;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-color" args={[colors, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={particleSize}
        map={spriteTex ?? undefined}
        vertexColors
        transparent
        opacity={opacityScale}
        sizeAttenuation
        depthWrite={false}
        alphaTest={0.01}
      />
    </points>
  );
}

export default function VolumetricParticlesCanvas({
  count,
  pm25,
  windSpeedKmh,
  windDirDeg,
  aqiBand,
  isDark,
  paused,
  intensity,
}: {
  count: number;
  pm25: number;
  windSpeedKmh: number;
  windDirDeg: number;
  aqiBand: AqiAtmosphereBand;
  isDark: boolean;
  paused: boolean;
  intensity: "full" | "ambient";
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 0, 10], fov: 46 }}
      gl={{ antialias: false, alpha: true, powerPreference: "low-power" }}
      style={{ pointerEvents: "none" }}
    >
      <ParticleCloud
        count={count}
        pm25={pm25}
        windSpeedKmh={windSpeedKmh}
        windDirDeg={windDirDeg}
        aqiBand={aqiBand}
        isDark={isDark}
        paused={paused}
        intensity={intensity}
      />
    </Canvas>
  );
}
