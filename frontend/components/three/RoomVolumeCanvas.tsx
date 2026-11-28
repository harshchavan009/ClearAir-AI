"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { createParticleSeeds, getScenePalette } from "@/lib/three-utils";

function RoomAirflow({
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  ach,
  isDark,
  paused,
}: {
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  ach: number;
  isDark: boolean;
  paused: boolean;
}) {
  const palette = getScenePalette(isDark, hasPurifier && ach >= 4 ? "good" : "moderate");
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => createParticleSeeds(90, 4.2, 2.2, 3.2), []);

  const side = Math.min(4.6, Math.max(2.2, Math.sqrt(Math.max(40, areaSqft)) * 0.24));
  const hScale = Math.min(2.6, Math.max(1.4, ceilingHeightFt * 0.19));
  const circulationSpeed = hasPurifier ? 0.55 + Math.min(2.4, ach * 0.28) : 0.22;

  useFrame((state) => {
    if (paused || !meshRef.current) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < 90; i += 1) {
      const s = seeds[i];
      const ang = s.phase + t * circulationSpeed;
      const rx = (side * 0.36) * (0.45 + (i % 5) * 0.11);
      const px = Math.cos(ang) * rx;
      const pz = Math.sin(ang) * (rx * 0.72);
      const py = 0.3 + (((s.y + 2.75) / 5.5) * (hScale - 0.35));
      dummy.position.set(px, py, pz);
      dummy.scale.setScalar(hasPurifier ? 0.042 : 0.056);
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={0.9} />
      <directionalLight position={[5, 7, 5]} intensity={0.8} />

      {/* Floor Slab + Crisp Architectural Floor Grid */}
      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[side, 0.08, side * 0.8]} />
        <meshStandardMaterial color={palette.surface} roughness={0.95} />
      </mesh>
      <gridHelper args={[side, 8, palette.buildingEdge, palette.grid]} position={[0, 0.005, 0]} />

      {/* Back & Left Translucent Room Walls */}
      <mesh position={[0, hScale / 2, -(side * 0.4)]}>
        <planeGeometry args={[side, hScale]} />
        <meshStandardMaterial color={palette.building} transparent opacity={0.18} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[-side / 2, hScale / 2, 0]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[side * 0.8, hScale]} />
        <meshStandardMaterial color={palette.building} transparent opacity={0.16} side={THREE.DoubleSide} />
      </mesh>

      {/* Translucent Room Envelope Wireframe */}
      <mesh position={[0, hScale / 2, 0]}>
        <boxGeometry args={[side, hScale, side * 0.8]} />
        <meshStandardMaterial
          color={palette.buildingEdge}
          wireframe
          transparent
          opacity={0.48}
        />
      </mesh>

      {/* Purifier Tower Unit (if active) + Intake Ring */}
      {hasPurifier && (
        <group position={[-side * 0.28, 0.38, -side * 0.2]}>
          <mesh>
            <cylinderGeometry args={[0.18, 0.2, 0.76, 20]} />
            <meshStandardMaterial color={palette.cleanAir} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.39, 0]}>
            <cylinderGeometry args={[0.17, 0.17, 0.03, 20]} />
            <meshStandardMaterial color={palette.accent} />
          </mesh>
          <mesh position={[0, -0.35, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.25, 0.42, 24]} />
            <meshBasicMaterial color={palette.cleanAir} transparent opacity={0.35} side={THREE.DoubleSide} />
          </mesh>
        </group>
      )}

      {/* Indicative Recirculation Streams */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, 90]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color={hasPurifier ? palette.cleanAir : "#C47D18"}
          transparent
          opacity={hasPurifier ? 0.8 : 0.68}
        />
      </instancedMesh>
    </>
  );
}

export default function RoomVolumeCanvas({
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  ach,
  isDark,
  paused,
}: {
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  ach: number;
  isDark: boolean;
  paused: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [3.9, 2.7, 4.6], fov: 38 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <RoomAirflow
        areaSqft={areaSqft}
        ceilingHeightFt={ceilingHeightFt}
        hasPurifier={hasPurifier}
        ach={ach}
        isDark={isDark}
        paused={paused}
      />
    </Canvas>
  );
}
