"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createParticleSeeds, getScenePalette } from "@/lib/three-utils";
import type { AqiAtmosphereBand } from "@/lib/labels";

function ParticlesField({
  pm25,
  windSpeedKmh,
  windDirDeg,
  aqiBand,
  isDark,
  paused,
}: {
  pm25: number;
  windSpeedKmh: number;
  windDirDeg: number;
  aqiBand: AqiAtmosphereBand;
  isDark: boolean;
  paused: boolean;
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => createParticleSeeds(180, 11, 5.5, 5.5), []);
  const palette = getScenePalette(isDark, aqiBand);

  const activeCount = Math.min(180, Math.max(36, Math.round(32 + pm25 * 0.72)));
  const rad = (windDirDeg * Math.PI) / 180;
  const vx = Math.cos(rad) * (0.14 + windSpeedKmh * 0.025);
  const vz = Math.sin(rad) * (0.06 + windSpeedKmh * 0.012);

  useFrame((state) => {
    if (paused || !meshRef.current) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < 180; i += 1) {
      if (i >= activeCount) {
        dummy.scale.set(0, 0, 0);
        dummy.updateMatrix();
        meshRef.current.setMatrixAt(i, dummy.matrix);
        continue;
      }
      const s = seeds[i];
      const px = ((((s.x + t * vx) % 11) + 16.5) % 11) - 5.5;
      const py = s.y + Math.sin(t * 0.7 + s.phase) * 0.18;
      const pz = ((((s.z + t * vz) % 5.5) + 8.25) % 5.5) - 2.75;
      dummy.position.set(px, py, pz);
      const radScale = s.scale * (0.032 + Math.min(0.035, pm25 * 0.00018));
      dummy.scale.setScalar(radScale);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[4, 6, 4]} intensity={0.7} />
      <instancedMesh ref={meshRef} args={[undefined, undefined, 180]}>
        <icosahedronGeometry args={[1, 1]} />
        <meshStandardMaterial color={palette.particulate} roughness={0.65} metalness={0.05} transparent opacity={0.78} />
      </instancedMesh>
    </>
  );
}

export default function ParticleAtmosphereCanvas({
  pm25,
  windSpeedKmh,
  windDirDeg,
  aqiBand,
  isDark,
  paused,
}: {
  pm25: number;
  windSpeedKmh: number;
  windDirDeg: number;
  aqiBand: AqiAtmosphereBand;
  isDark: boolean;
  paused: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [0, 0.2, 6.2], fov: 42 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <ParticlesField
        pm25={pm25}
        windSpeedKmh={windSpeedKmh}
        windDirDeg={windDirDeg}
        aqiBand={aqiBand}
        isDark={isDark}
        paused={paused}
      />
    </Canvas>
  );
}
