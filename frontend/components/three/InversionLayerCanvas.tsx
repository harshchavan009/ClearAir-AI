"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createParticleSeeds, getScenePalette, hashUnit } from "@/lib/three-utils";

interface BuildingSpec {
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

function createCityBlocks(): BuildingSpec[] {
  const blocks: BuildingSpec[] = [];
  for (let gx = -2; gx <= 2; gx += 1) {
    for (let gz = -1; gz <= 1; gz += 1) {
      const idx = (gx + 2) * 3 + (gz + 1);
      blocks.push({
        x: gx * 1.45 + (hashUnit(idx, 11) - 0.5) * 0.25,
        z: gz * 1.4 + (hashUnit(idx, 12) - 0.5) * 0.25,
        w: 0.72 + hashUnit(idx, 13) * 0.32,
        d: 0.72 + hashUnit(idx, 14) * 0.32,
        h: 0.55 + hashUnit(idx, 15) * 1.35,
      });
    }
  }
  return blocks;
}

function InversionBasin({
  hourOfDay,
  ceilingOverrideY,
  hasInversion = false,
  isDark,
  paused,
}: {
  hourOfDay: number;
  ceilingOverrideY?: number | null;
  hasInversion?: boolean;
  isDark: boolean;
  paused: boolean;
}) {
  const blocks = useMemo(() => createCityBlocks(), []);
  const seeds = useMemo(() => createParticleSeeds(130, 7.2, 2.2, 4.4), []);
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Boundary layer ceiling height peaks in sunny afternoon (hour 14-15), or comes from live Open-Meteo BLH
  const solarFactor = Math.max(0, Math.sin(((hourOfDay - 6) / 14) * Math.PI));
  const ceilingY =
    typeof ceilingOverrideY === "number"
      ? ceilingOverrideY
      : hourOfDay >= 6 && hourOfDay <= 20
        ? 1.15 + solarFactor * 2.15
        : 1.05;
  const trappedSeverity = ceilingY < 1.75 ? "severe" : ceilingY < 2.4 ? "moderate" : "good";
  const palette = getScenePalette(isDark, trappedSeverity);

  useFrame((state) => {
    if (paused || !meshRef.current) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < 130; i += 1) {
      const s = seeds[i];
      const maxH = Math.max(0.45, ceilingY - 0.25);
      const yFrac = (s.y + 2.75) / 5.5;
      const py = 0.25 + yFrac * maxH + Math.sin(t * 0.9 + s.phase) * 0.08;
      const px = s.x + Math.sin(t * 0.4 + s.phase) * (0.25 + solarFactor * 0.45);
      dummy.position.set(px, py, s.z);
      dummy.scale.setScalar(s.scale * (ceilingY < 1.8 ? 0.068 : 0.048));
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, 10, 22]} />
      <hemisphereLight args={[isDark ? "#9FB4C8" : "#F8F6F1", isDark ? "#1B2128" : "#ACA596", isDark ? 0.55 : 0.85]} />
      <directionalLight
        castShadow
        position={[6, 10, 6]}
        intensity={isDark ? 0.9 : 1.15}
        color={isDark ? "#DDE8F2" : "#FFF8EC"}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
      />

      {/* Valley Ground Basin */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[9.5, 0.1, 6.2]} />
        <meshStandardMaterial color={palette.surface} roughness={0.95} />
      </mesh>
      <gridHelper args={[9.2, 18, palette.grid, palette.grid]} position={[0, 0.005, 0]} />

      {/* Low-Poly Urban Skyline with depth & crisp edges */}
      {blocks.map((b, idx) => (
        <group key={idx} position={[b.x, b.h / 2, b.z]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={[b.w, b.h, b.d]} />
            <meshStandardMaterial color={palette.building} roughness={0.72} metalness={0.08} />
          </mesh>
          <mesh position={[0, b.h / 2 - 0.02, 0]}>
            <boxGeometry args={[b.w + 0.015, 0.04, b.d + 0.015]} />
            <meshStandardMaterial color={palette.buildingEdge} roughness={0.55} />
          </mesh>
        </group>
      ))}

      {/* Render warm thermal inversion lid ONLY when telemetry or selected hour indicates a real cap */}
      {hasInversion && (
        <mesh position={[0, ceilingY, 0]}>
          <boxGeometry args={[9.2, 0.06, 5.8]} />
          <meshStandardMaterial
            color="#D88929"
            transparent
            opacity={0.34}
            roughness={0.3}
          />
        </mesh>
      )}

      {/* Surface PM2.5 Plume */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, 130]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial color={palette.particulate} transparent opacity={0.85} roughness={0.5} />
      </instancedMesh>
    </>
  );
}

export default function InversionLayerCanvas({
  hourOfDay,
  ceilingOverrideY,
  hasInversion = false,
  isDark,
  paused,
}: {
  hourOfDay: number;
  ceilingOverrideY?: number | null;
  hasInversion?: boolean;
  isDark: boolean;
  paused: boolean;
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [5.4, 3.3, 6.4], fov: 38 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <InversionBasin
        hourOfDay={hourOfDay}
        ceilingOverrideY={ceilingOverrideY}
        hasInversion={hasInversion}
        isDark={isDark}
        paused={paused}
      />
    </Canvas>
  );
}
