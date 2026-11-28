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
  isDark,
  paused,
}: {
  hourOfDay: number;
  isDark: boolean;
  paused: boolean;
}) {
  const blocks = useMemo(() => createCityBlocks(), []);
  const seeds = useMemo(() => createParticleSeeds(130, 7.2, 2.2, 4.4), []);
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);

  // Boundary layer ceiling height peaks in sunny afternoon (hour 14-15), drops low at dawn/night
  const solarFactor = Math.max(0, Math.sin(((hourOfDay - 6) / 14) * Math.PI));
  const ceilingY = hourOfDay >= 6 && hourOfDay <= 20 ? 1.15 + solarFactor * 2.15 : 1.05;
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
      <ambientLight intensity={0.85} />
      <directionalLight position={[6, 9, 5]} intensity={0.8} />

      {/* Valley Ground Basin */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[9.5, 0.1, 6.2]} />
        <meshStandardMaterial color={palette.surface} roughness={0.95} />
      </mesh>

      {/* Low-Poly Urban Skyline */}
      {blocks.map((b, idx) => (
        <mesh key={idx} position={[b.x, b.h / 2, b.z]}>
          <boxGeometry args={[b.w, b.h, b.d]} />
          <meshStandardMaterial color={palette.building} roughness={0.75} metalness={0.08} />
        </mesh>
      ))}

      {/* Warm Thermal Inversion Ceiling Layer */}
      <mesh position={[0, ceilingY, 0]}>
        <boxGeometry args={[9.2, 0.06, 5.8]} />
        <meshStandardMaterial
          color={ceilingY < 1.8 ? "#D88929" : palette.cleanAir}
          transparent
          opacity={ceilingY < 1.8 ? 0.34 : 0.16}
          roughness={0.3}
        />
      </mesh>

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
  isDark,
  paused,
}: {
  hourOfDay: number;
  isDark: boolean;
  paused: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [5.4, 3.3, 6.4], fov: 38 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <InversionBasin hourOfDay={hourOfDay} isDark={isDark} paused={paused} />
    </Canvas>
  );
}
