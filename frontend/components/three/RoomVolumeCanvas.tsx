"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createParticleSeeds, getScenePalette } from "@/lib/three-utils";

const PARTICLE_COUNT = 120;

function RoomFurniture({
  roomKey,
  width,
  depth,
  wallH,
  isDark,
  accent,
}: {
  roomKey: string;
  width: number;
  depth: number;
  wallH: number;
  isDark: boolean;
  accent: string;
}) {
  const wood = isDark ? "#5E4836" : "#8F6B4A";
  const woodDark = isDark ? "#433224" : "#6E5036";
  const slate = isDark ? "#3B4450" : "#5F6A78";
  const fabricLight = isDark ? "#CFD6DE" : "#F6F4EE";
  const pillowColor = isDark ? "#DCE3EB" : "#FAF9F5";
  const rugColor = isDark ? "#28303A" : "#D8D1C4";
  const cabinetColor = isDark ? "#2F3742" : "#DDD6C7";
  const steel = isDark ? "#8A95A1" : "#B0B8C1";
  const counterTop = isDark ? "#414B57" : "#EAE6DC";

  // --- LIVING ROOM ---
  if (roomKey === "living_room") {
    const sofaW = Math.min(2.1, width * 0.56);
    const sofaZ = -depth * 0.28;
    const sofaX = -width * 0.04;
    const tvWallX = -width * 0.5 + 0.22;
    return (
      <group>
        {/* Large Living Rug */}
        <mesh position={[sofaX + 0.1, 0.012, 0.1]}>
          <boxGeometry args={[width * 0.62, 0.018, depth * 0.58]} />
          <meshStandardMaterial color={rugColor} roughness={0.96} />
        </mesh>

        {/* 3-Seat Sofa: Base, Backrest, Armrests, Seat Cushions & Accent Pillows */}
        <group position={[sofaX, 0, sofaZ]}>
          <mesh position={[0, 0.20, 0]}>
            <boxGeometry args={[sofaW, 0.26, 0.78]} />
            <meshStandardMaterial color={slate} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.52, -0.32]}>
            <boxGeometry args={[sofaW, 0.44, 0.16]} />
            <meshStandardMaterial color={slate} roughness={0.82} />
          </mesh>
          <mesh position={[-sofaW * 0.5 + 0.07, 0.39, 0]}>
            <boxGeometry args={[0.14, 0.28, 0.78]} />
            <meshStandardMaterial color={slate} roughness={0.8} />
          </mesh>
          <mesh position={[sofaW * 0.5 - 0.07, 0.39, 0]}>
            <boxGeometry args={[0.14, 0.28, 0.78]} />
            <meshStandardMaterial color={slate} roughness={0.8} />
          </mesh>
          {[-0.31, 0, 0.31].map((frac, idx) => (
            <mesh key={idx} position={[sofaW * frac, 0.36, 0.04]}>
              <boxGeometry args={[sofaW * 0.28, 0.08, 0.62]} />
              <meshStandardMaterial color={accent} roughness={0.85} />
            </mesh>
          ))}
          <mesh position={[-sofaW * 0.34, 0.51, -0.18]} rotation={[0.25, 0.2, 0]}>
            <boxGeometry args={[0.28, 0.24, 0.10]} />
            <meshStandardMaterial color={pillowColor} roughness={0.85} />
          </mesh>
          <mesh position={[sofaW * 0.34, 0.51, -0.18]} rotation={[0.25, -0.2, 0]}>
            <boxGeometry args={[0.28, 0.24, 0.10]} />
            <meshStandardMaterial color={pillowColor} roughness={0.85} />
          </mesh>
        </group>

        {/* Timber Coffee Table */}
        <group position={[sofaX, 0, sofaZ + 0.96]}>
          <mesh position={[0, 0.28, 0]}>
            <boxGeometry args={[Math.min(1.2, width * 0.34), 0.055, 0.56]} />
            <meshStandardMaterial color={wood} roughness={0.58} />
          </mesh>
          {[
            [-0.45, -0.22],
            [0.45, -0.22],
            [-0.45, 0.22],
            [0.45, 0.22],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.14, lz]}>
              <boxGeometry args={[0.05, 0.26, 0.05]} />
              <meshStandardMaterial color={woodDark} roughness={0.6} />
            </mesh>
          ))}
        </group>

        {/* Media Console + Flat-Screen TV on Left Wall */}
        <group position={[tvWallX, 0, 0.12]}>
          <mesh position={[0, 0.24, 0]}>
            <boxGeometry args={[0.36, 0.44, 1.32]} />
            <meshStandardMaterial color={woodDark} roughness={0.66} />
          </mesh>
          <mesh position={[-0.08, 0.88, 0]}>
            <boxGeometry args={[0.06, 0.66, 1.14]} />
            <meshStandardMaterial color="#181C22" roughness={0.3} metalness={0.3} />
          </mesh>
          <mesh position={[-0.04, 0.88, 0]}>
            <boxGeometry args={[0.01, 0.58, 1.06]} />
            <meshStandardMaterial color={isDark ? "#233344" : "#2D4256"} emissive={accent} emissiveIntensity={0.18} />
          </mesh>
        </group>

        {/* Standing Floor Lamp */}
        <group position={[width * 0.34, 0, -depth * 0.34]}>
          <mesh position={[0, 0.66, 0]}>
            <cylinderGeometry args={[0.025, 0.03, 1.30, 12]} />
            <meshStandardMaterial color={woodDark} roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.34, 0]}>
            <cylinderGeometry args={[0.13, 0.18, 0.24, 18]} />
            <meshStandardMaterial color="#FFF1D0" emissive="#FFB957" emissiveIntensity={isDark ? 0.65 : 0.32} />
          </mesh>
        </group>
      </group>
    );
  }

  // --- KITCHEN ---
  if (roomKey === "kitchen") {
    const backLen = width * 0.68;
    const leftLen = depth * 0.62;
    return (
      <group>
        {/* Back Base Cabinets + Countertop */}
        <mesh position={[-width * 0.12, 0.36, -depth * 0.5 + 0.30]}>
          <boxGeometry args={[backLen, 0.72, 0.56]} />
          <meshStandardMaterial color={cabinetColor} roughness={0.7} />
        </mesh>
        <mesh position={[-width * 0.12, 0.74, -depth * 0.5 + 0.30]}>
          <boxGeometry args={[backLen + 0.04, 0.05, 0.60]} />
          <meshStandardMaterial color={counterTop} roughness={0.4} />
        </mesh>

        {/* Left Counter Run + Sink Basin */}
        <mesh position={[-width * 0.5 + 0.30, 0.36, 0.08]}>
          <boxGeometry args={[0.56, 0.72, leftLen]} />
          <meshStandardMaterial color={cabinetColor} roughness={0.7} />
        </mesh>
        <mesh position={[-width * 0.5 + 0.30, 0.74, 0.08]}>
          <boxGeometry args={[0.60, 0.05, leftLen + 0.04]} />
          <meshStandardMaterial color={counterTop} roughness={0.4} />
        </mesh>
        <mesh position={[-width * 0.5 + 0.30, 0.77, 0.10]}>
          <boxGeometry args={[0.36, 0.02, 0.48]} />
          <meshStandardMaterial color={steel} metalness={0.55} roughness={0.3} />
        </mesh>
        <mesh position={[-width * 0.5 + 0.14, 0.89, 0.10]}>
          <cylinderGeometry args={[0.02, 0.02, 0.24, 12]} />
          <meshStandardMaterial color={steel} metalness={0.7} roughness={0.25} />
        </mesh>

        {/* 4-Burner Cooktop */}
        <group position={[-width * 0.16, 0.77, -depth * 0.5 + 0.30]}>
          <mesh>
            <boxGeometry args={[0.66, 0.025, 0.46]} />
            <meshStandardMaterial color="#1E2329" roughness={0.35} />
          </mesh>
          {[
            [-0.17, -0.11],
            [0.17, -0.11],
            [-0.17, 0.11],
            [0.17, 0.11],
          ].map(([bx, bz], idx) => (
            <mesh key={idx} position={[bx, 0.02, bz]}>
              <cylinderGeometry args={[0.075, 0.075, 0.015, 16]} />
              <meshStandardMaterial color="#3A424D" metalness={0.4} />
            </mesh>
          ))}
        </group>

        {/* Range Exhaust Hood / Chimney Directly Above Cooktop */}
        <group position={[-width * 0.16, Math.min(wallH - 0.55, 1.56), -depth * 0.5 + 0.26]}>
          <mesh>
            <boxGeometry args={[0.78, 0.14, 0.46]} />
            <meshStandardMaterial color={steel} metalness={0.55} roughness={0.32} />
          </mesh>
          <mesh position={[0, 0.28, -0.10]}>
            <boxGeometry args={[0.26, 0.46, 0.22]} />
            <meshStandardMaterial color={steel} metalness={0.55} roughness={0.35} />
          </mesh>
        </group>

        {/* Tall Refrigerator */}
        <group position={[width * 0.34, Math.min(wallH * 0.72, 1.58) * 0.5, -depth * 0.5 + 0.34]}>
          <mesh>
            <boxGeometry args={[0.64, Math.min(wallH * 0.72, 1.58), 0.60]} />
            <meshStandardMaterial color={isDark ? "#4D5866" : "#DCE1E6"} metalness={0.3} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.12, 0.305]}>
            <boxGeometry args={[0.62, 0.018, 0.015]} />
            <meshStandardMaterial color={slate} />
          </mesh>
        </group>
      </group>
    );
  }

  // --- STUDY ROOM ---
  if (roomKey === "study_room") {
    const deskX = -width * 0.08;
    const deskZ = -depth * 0.5 + 0.46;
    return (
      <group>
        <mesh position={[0, 0.012, 0.14]}>
          <boxGeometry args={[width * 0.56, 0.018, depth * 0.48]} />
          <meshStandardMaterial color={rugColor} roughness={0.95} />
        </mesh>

        {/* Wide Study Desk */}
        <group position={[deskX, 0, deskZ]}>
          <mesh position={[0, 0.66, 0]}>
            <boxGeometry args={[1.46, 0.055, 0.68]} />
            <meshStandardMaterial color={wood} roughness={0.58} />
          </mesh>
          {[
            [-0.66, -0.28],
            [0.66, -0.28],
            [-0.66, 0.28],
            [0.66, 0.28],
          ].map(([lx, lz], idx) => (
            <mesh key={idx} position={[lx, 0.33, lz]}>
              <boxGeometry args={[0.06, 0.64, 0.06]} />
              <meshStandardMaterial color={woodDark} roughness={0.6} />
            </mesh>
          ))}
          {/* Monitor & Keyboard */}
          <mesh position={[0, 0.78, -0.14]}>
            <boxGeometry args={[0.06, 0.16, 0.06]} />
            <meshStandardMaterial color="#2D353F" />
          </mesh>
          <mesh position={[0, 0.96, -0.16]}>
            <boxGeometry args={[0.66, 0.40, 0.035]} />
            <meshStandardMaterial color="#1E242B" />
          </mesh>
          <mesh position={[0, 0.96, -0.14]}>
            <boxGeometry args={[0.60, 0.34, 0.01]} />
            <meshStandardMaterial color={accent} emissive={accent} emissiveIntensity={0.22} />
          </mesh>
          <mesh position={[0, 0.698, 0.12]}>
            <boxGeometry args={[0.38, 0.02, 0.14]} />
            <meshStandardMaterial color="#303842" />
          </mesh>
          {/* Desk Lamp */}
          <mesh position={[0.54, 0.80, -0.14]}>
            <cylinderGeometry args={[0.04, 0.06, 0.22, 12]} />
            <meshStandardMaterial color={slate} />
          </mesh>
          <mesh position={[0.54, 0.92, -0.14]}>
            <cylinderGeometry args={[0.08, 0.12, 0.14, 16]} />
            <meshStandardMaterial color="#FFF1D0" emissive="#FFB957" emissiveIntensity={isDark ? 0.6 : 0.3} />
          </mesh>
        </group>

        {/* Office Chair */}
        <group position={[deskX, 0, deskZ + 0.56]}>
          <mesh position={[0, 0.22, 0]}>
            <cylinderGeometry args={[0.04, 0.24, 0.38, 12]} />
            <meshStandardMaterial color={slate} roughness={0.6} />
          </mesh>
          <mesh position={[0, 0.42, 0]}>
            <boxGeometry args={[0.46, 0.07, 0.46]} />
            <meshStandardMaterial color={accent} roughness={0.8} />
          </mesh>
          <mesh position={[0, 0.66, 0.20]}>
            <boxGeometry args={[0.44, 0.44, 0.07]} />
            <meshStandardMaterial color={accent} roughness={0.8} />
          </mesh>
        </group>

        {/* Tall Bookshelf on Left Wall */}
        <group position={[-width * 0.5 + 0.22, Math.min(wallH * 0.72, 1.56) * 0.5, -depth * 0.14]}>
          <mesh>
            <boxGeometry args={[0.34, Math.min(wallH * 0.72, 1.56), 0.92]} />
            <meshStandardMaterial color={woodDark} roughness={0.72} />
          </mesh>
          {[-0.4, 0, 0.4].map((yf, idx) => (
            <mesh key={idx} position={[0.175, yf, 0]}>
              <boxGeometry args={[0.02, 0.24, 0.80]} />
              <meshStandardMaterial color={idx === 1 ? accent : fabricLight} roughness={0.8} />
            </mesh>
          ))}
        </group>
      </group>
    );
  }

  // --- BEDROOM & CHILDREN'S ROOM ---
  const isChild = roomKey === "childrens_room";
  const bedW = isChild ? Math.min(1.02, width * 0.34) : Math.min(1.38, width * 0.44);
  const bedD = isChild ? Math.min(1.62, depth * 0.54) : Math.min(1.88, depth * 0.62);
  const bedX = -width * 0.08;
  const bedZ = -depth * 0.5 + bedD * 0.5 + 0.12;
  const tableX = bedX + bedW * 0.5 + 0.30;
  const tableZ = -depth * 0.5 + 0.24;
  const wardrobeX = -width * 0.5 + 0.27;
  const wardrobeZ = -depth * 0.18;
  const wardrobeH = Math.min(wallH * 0.74, 1.56);
  const duvetColor = isChild ? (isDark ? "#D19345" : "#C47D18") : accent;

  return (
    <group>
      {/* Woven Under-Bed Area Rug */}
      <mesh position={[bedX + 0.06, 0.012, bedZ + 0.12]}>
        <boxGeometry args={[bedW + 0.72, 0.018, bedD + 0.46]} />
        <meshStandardMaterial color={rugColor} roughness={0.96} />
      </mesh>

      {/* Upholstered Headboard */}
      <mesh position={[bedX, 0.46, bedZ - bedD * 0.5 - 0.03]}>
        <boxGeometry args={[bedW + 0.08, 0.90, 0.08]} />
        <meshStandardMaterial color={slate} roughness={0.75} />
      </mesh>

      {/* Solid Timber Bed Frame + Corner Posts */}
      <mesh position={[bedX, 0.17, bedZ]}>
        <boxGeometry args={[bedW + 0.06, 0.14, bedD + 0.04]} />
        <meshStandardMaterial color={wood} roughness={0.62} />
      </mesh>
      {[
        [bedX - bedW * 0.48, bedZ - bedD * 0.48],
        [bedX + bedW * 0.48, bedZ - bedD * 0.48],
        [bedX - bedW * 0.48, bedZ + bedD * 0.48],
        [bedX + bedW * 0.48, bedZ + bedD * 0.48],
      ].map(([lx, lz], idx) => (
        <mesh key={idx} position={[lx, 0.06, lz]}>
          <boxGeometry args={[0.06, 0.12, 0.06]} />
          <meshStandardMaterial color={woodDark} roughness={0.6} />
        </mesh>
      ))}

      {/* Fitted Mattress */}
      <mesh position={[bedX, 0.31, bedZ]}>
        <boxGeometry args={[bedW - 0.04, 0.18, bedD - 0.04]} />
        <meshStandardMaterial color={fabricLight} roughness={0.88} />
      </mesh>

      {/* Duvet Cover + Crisp Folded Sheet Cuff */}
      <mesh position={[bedX, 0.34, bedZ + bedD * 0.16]}>
        <boxGeometry args={[bedW + 0.02, 0.16, bedD * 0.66]} />
        <meshStandardMaterial color={duvetColor} roughness={0.82} />
      </mesh>
      <mesh position={[bedX, 0.405, bedZ - bedD * 0.13]}>
        <boxGeometry args={[bedW + 0.03, 0.055, 0.18]} />
        <meshStandardMaterial color={pillowColor} roughness={0.85} />
      </mesh>

      {/* Sleeping Pillows */}
      {isChild ? (
        <mesh position={[bedX, 0.45, bedZ - bedD * 0.34]} rotation={[0.26, 0, 0]}>
          <boxGeometry args={[bedW * 0.62, 0.10, 0.28]} />
          <meshStandardMaterial color={pillowColor} roughness={0.86} />
        </mesh>
      ) : (
        <>
          <mesh position={[bedX - bedW * 0.23, 0.45, bedZ - bedD * 0.34]} rotation={[0.26, 0, 0]}>
            <boxGeometry args={[bedW * 0.40, 0.10, 0.28]} />
            <meshStandardMaterial color={pillowColor} roughness={0.86} />
          </mesh>
          <mesh position={[bedX + bedW * 0.23, 0.45, bedZ - bedD * 0.34]} rotation={[0.26, 0, 0]}>
            <boxGeometry args={[bedW * 0.40, 0.10, 0.28]} />
            <meshStandardMaterial color={pillowColor} roughness={0.86} />
          </mesh>
        </>
      )}

      {/* Bedside Nightstand & Warm Glowing Table Lamp */}
      {tableX + 0.18 < width * 0.48 && (
        <group position={[tableX, 0, tableZ]}>
          <mesh position={[0, 0.23, 0]}>
            <boxGeometry args={[0.38, 0.42, 0.36]} />
            <meshStandardMaterial color={wood} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.29, 0.185]}>
            <boxGeometry args={[0.30, 0.015, 0.015]} />
            <meshStandardMaterial color={woodDark} />
          </mesh>
          <mesh position={[0, 0.23, 0.19]}>
            <boxGeometry args={[0.08, 0.02, 0.015]} />
            <meshStandardMaterial color={isDark ? "#9AA5B1" : "#545C66"} metalness={0.4} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.50, 0]}>
            <cylinderGeometry args={[0.045, 0.065, 0.12, 16]} />
            <meshStandardMaterial color={isDark ? "#8A95A1" : "#4E5761"} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.64, 0]}>
            <cylinderGeometry args={[0.09, 0.14, 0.18, 20]} />
            <meshStandardMaterial
              color="#FFF1D0"
              emissive="#FFB957"
              emissiveIntensity={isDark ? 0.68 : 0.35}
              roughness={0.75}
            />
          </mesh>
        </group>
      )}

      {/* Wardrobe / Toy Storage Cabinet Against Left Wall */}
      <group position={[wardrobeX, wardrobeH * 0.5 + 0.02, wardrobeZ]}>
        <mesh>
          <boxGeometry args={[0.42, wardrobeH, 0.84]} />
          <meshStandardMaterial color={cabinetColor} roughness={0.78} />
        </mesh>
        <mesh position={[0.215, 0, 0]}>
          <boxGeometry args={[0.01, wardrobeH - 0.08, 0.012]} />
          <meshStandardMaterial color={woodDark} />
        </mesh>
        <mesh position={[0.22, 0.04, -0.06]}>
          <boxGeometry args={[0.015, 0.18, 0.018]} />
          <meshStandardMaterial color={isDark ? "#9AA5B1" : "#5B646F"} metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0.22, 0.04, 0.06]}>
          <boxGeometry args={[0.015, 0.18, 0.018]} />
          <meshStandardMaterial color={isDark ? "#9AA5B1" : "#5B646F"} metalness={0.5} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

function RoomScene({
  roomKey,
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  ach,
  isDark,
  paused,
  ventilationType,
  hasExhaust,
  smokePresent,
}: {
  roomKey: string;
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  ach: number;
  isDark: boolean;
  paused: boolean;
  ventilationType: string;
  hasExhaust: boolean;
  smokePresent: boolean;
}) {
  const palette = getScenePalette(isDark, hasPurifier && ach >= 4 ? "good" : "moderate");
  const meshRef = useRef<THREE.InstancedMesh | null>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const seeds = useMemo(() => createParticleSeeds(PARTICLE_COUNT, 4.0, 2.2, 3.2), []);

  const width = Math.min(5.0, Math.max(2.9, Math.sqrt(Math.max(60, areaSqft)) * 0.27));
  const depth = width * 0.82;
  const wallH = Math.min(2.9, Math.max(1.65, ceilingHeightFt * 0.21));
  const circulationSpeed = hasPurifier ? 0.55 + Math.min(2.3, ach * 0.26) : smokePresent ? 0.32 : 0.20;

  const floorOak = isDark ? "#4C3B2B" : "#C9AA7E";
  const floorPlankLine = isDark ? "#382A1E" : "#B09064";
  const wallPlaster = isDark ? "#212831" : "#ECE7DC";
  const baseboard = isDark ? "#333D4A" : "#D6CFC0";
  const wallTrimTop = isDark ? "#434E5E" : "#B9B1A0";
  const windowFrame = isDark ? "#505C6B" : "#5F584D";
  const glassTint = isDark ? "#375A78" : "#A6CCE8";

  const purX = width * 0.34;
  const purZ = depth * 0.24;

  useFrame((state) => {
    if (paused || !meshRef.current) return;
    const t = state.clock.getElapsedTime();
    for (let i = 0; i < PARTICLE_COUNT; i += 1) {
      const s = seeds[i];
      if (hasPurifier) {
        const cycle = (t * circulationSpeed * 0.32 + s.phase / (Math.PI * 2)) % 1;
        const spread = 0.22 + cycle * (width * 0.42);
        const angle = s.phase * 2.1 + t * circulationSpeed * 1.15;
        const px = purX * (1 - cycle * 0.72) + Math.cos(angle) * spread * 0.78;
        const pz = purZ * (1 - cycle * 0.72) + Math.sin(angle) * spread * 0.65;
        const py = 0.72 + Math.sin(cycle * Math.PI) * (wallH - 0.92);
        dummy.position.set(
          Math.max(-width * 0.43, Math.min(width * 0.43, px)),
          py,
          Math.max(-depth * 0.42, Math.min(depth * 0.42, pz))
        );
        dummy.scale.setScalar(0.032 + (1 - Math.abs(cycle - 0.5) * 1.8) * 0.015);
      } else {
        const drift = t * (smokePresent ? 0.34 : 0.22) + s.phase;
        const px = Math.cos(drift) * (width * 0.36);
        const pz = Math.sin(drift * 0.85) * (depth * 0.34);
        const py = 0.45 + (((s.y + 1.2) / 2.4) * (wallH - 0.75));
        dummy.position.set(px, py, pz);
        dummy.scale.setScalar(smokePresent ? 0.056 : 0.044);
      }
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  const ceilingBoxGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(width, wallH, depth)), [width, wallH, depth]);
  const particleColor = smokePresent && !hasPurifier ? "#A33730" : hasPurifier ? palette.cleanAir : "#C47D18";
  const showExhaustFan = hasExhaust || ventilationType === "exhaust_fan";

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <ambientLight intensity={isDark ? 0.75 : 1.0} />
      <directionalLight position={[5.5, 8.0, 5.2]} intensity={isDark ? 1.0 : 0.95} />
      <directionalLight position={[-4.0, 4.0, 3.0]} intensity={0.35} />
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={3.3}
        maxDistance={8.8}
        minPolarAngle={0.28}
        maxPolarAngle={Math.PI / 2 - 0.05}
        target={[0, wallH * 0.36, 0]}
      />

      {/* Structural Floor Slab + Warm Hardwood Plank Deck */}
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[width + 0.14, 0.10, depth + 0.14]} />
        <meshStandardMaterial color={baseboard} roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.002, 0]}>
        <boxGeometry args={[width, 0.012, depth]} />
        <meshStandardMaterial color={floorOak} roughness={0.78} />
      </mesh>
      {[-0.36, -0.18, 0, 0.18, 0.36].map((frac, idx) => (
        <mesh key={idx} position={[0, 0.009, depth * frac]}>
          <boxGeometry args={[width - 0.04, 0.003, 0.012]} />
          <meshStandardMaterial color={floorPlankLine} roughness={0.9} />
        </mesh>
      ))}

      {/* Back & Left Architectural Cutaway Walls + Baseboard & Crown Trim */}
      <mesh position={[0, wallH * 0.5, -depth * 0.5 - 0.04]}>
        <boxGeometry args={[width + 0.16, wallH, 0.08]} />
        <meshStandardMaterial color={wallPlaster} roughness={0.92} />
      </mesh>
      <mesh position={[-width * 0.5 - 0.04, wallH * 0.5, 0]}>
        <boxGeometry args={[0.08, wallH, depth + 0.08]} />
        <meshStandardMaterial color={wallPlaster} roughness={0.92} />
      </mesh>
      <mesh position={[0, 0.06, -depth * 0.5 + 0.012]}>
        <boxGeometry args={[width, 0.12, 0.025]} />
        <meshStandardMaterial color={baseboard} roughness={0.75} />
      </mesh>
      <mesh position={[-width * 0.5 + 0.012, 0.06, 0]}>
        <boxGeometry args={[0.025, 0.12, depth]} />
        <meshStandardMaterial color={baseboard} roughness={0.75} />
      </mesh>
      <mesh position={[0, wallH + 0.015, -depth * 0.5 - 0.04]}>
        <boxGeometry args={[width + 0.18, 0.03, 0.10]} />
        <meshStandardMaterial color={wallTrimTop} roughness={0.65} />
      </mesh>
      <mesh position={[-width * 0.5 - 0.04, wallH + 0.015, 0]}>
        <boxGeometry args={[0.10, 0.03, depth + 0.10]} />
        <meshStandardMaterial color={wallTrimTop} roughness={0.65} />
      </mesh>

      {/* Framed Double-Pane Window on Back Wall */}
      <group position={[width * 0.25, wallH * 0.56, -depth * 0.5 + 0.01]}>
        <mesh>
          <boxGeometry args={[Math.min(1.06, width * 0.30), Math.min(0.92, wallH * 0.44), 0.045]} />
          <meshStandardMaterial color={windowFrame} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[Math.min(0.94, width * 0.26), Math.min(0.80, wallH * 0.38)]} />
          <meshStandardMaterial
            color={glassTint}
            emissive={glassTint}
            emissiveIntensity={isDark ? 0.15 : 0.28}
            transparent
            opacity={0.78}
            roughness={0.18}
            metalness={0.1}
          />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[0.03, Math.min(0.82, wallH * 0.39), 0.016]} />
          <meshStandardMaterial color={windowFrame} />
        </mesh>
        <mesh position={[0, 0, 0.032]}>
          <boxGeometry args={[Math.min(0.96, width * 0.27), 0.03, 0.016]} />
          <meshStandardMaterial color={windowFrame} />
        </mesh>
        <mesh position={[0, -Math.min(0.47, wallH * 0.23), 0.055]}>
          <boxGeometry args={[Math.min(1.14, width * 0.32), 0.04, 0.13]} />
          <meshStandardMaterial color={baseboard} roughness={0.65} />
        </mesh>
      </group>

      {/* Wall Exhaust Fan Grille (when Exhaust Fan / Chimney selected) */}
      {showExhaustFan && (
        <group position={[-width * 0.36, wallH * 0.74, -depth * 0.5 + 0.02]}>
          <mesh>
            <boxGeometry args={[0.38, 0.38, 0.04]} />
            <meshStandardMaterial color={isDark ? "#434E5E" : "#B8C0C8"} metalness={0.4} roughness={0.4} />
          </mesh>
          <mesh position={[0, 0, 0.025]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.14, 0.14, 0.02, 20]} />
            <meshStandardMaterial color="#1F262E" />
          </mesh>
        </group>
      )}

      {/* Interior Doorway Leaf & Handle on Left Wall */}
      <group position={[-width * 0.5 + 0.012, Math.min(wallH - 0.18, 1.72) * 0.5, depth * 0.25]}>
        <mesh>
          <boxGeometry args={[0.03, Math.min(wallH - 0.18, 1.72), 0.68]} />
          <meshStandardMaterial color={isDark ? "#47525F" : "#C5BCAC"} roughness={0.68} />
        </mesh>
        <mesh position={[0.024, -0.04, 0.24]}>
          <boxGeometry args={[0.02, 0.03, 0.09]} />
          <meshStandardMaterial color={isDark ? "#C4CDD5" : "#444C54"} metalness={0.6} roughness={0.25} />
        </mesh>
      </group>

      {/* Ceiling Volume Wireframe Envelope */}
      <lineSegments position={[0, wallH * 0.5, 0]} geometry={ceilingBoxGeo}>
        <lineBasicMaterial color={palette.buildingEdge} transparent opacity={0.34} />
      </lineSegments>

      {/* Distinct Architectural Furniture for Every Room Type */}
      <RoomFurniture roomKey={roomKey} width={width} depth={depth} wallH={wallH} isDark={isDark} accent={palette.accent} />

      {/* HEPA Tower Purifier Unit */}
      {hasPurifier ? (
        <group position={[purX, 0.38, purZ]}>
          <mesh>
            <cylinderGeometry args={[0.17, 0.19, 0.74, 24]} />
            <meshStandardMaterial color={isDark ? "#2D3642" : "#ECEAE4"} roughness={0.38} />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.185, 0.192, 0.22, 24]} />
            <meshStandardMaterial color={isDark ? "#1B2128" : "#3E4752"} roughness={0.65} />
          </mesh>
          <mesh position={[0, 0.38, 0]}>
            <cylinderGeometry args={[0.16, 0.16, 0.03, 24]} />
            <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={0.45} />
          </mesh>
          <mesh position={[0, -0.36, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.24, 0.42, 32]} />
            <meshBasicMaterial color={palette.cleanAir} transparent opacity={0.4} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ) : (
        <mesh position={[purX, 0.018, purZ]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.18, 0.24, 24]} />
          <meshBasicMaterial color={particleColor} transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Animated Airflow / Smoke Stream */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color={particleColor}
          transparent
          opacity={hasPurifier ? 0.85 : 0.72}
        />
      </instancedMesh>
    </>
  );
}

export default function RoomVolumeCanvas({
  roomKey = "bedroom",
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  ach,
  isDark,
  paused,
  ventilationType = "natural_windows",
  hasExhaust = false,
  smokePresent = false,
}: {
  roomKey?: string;
  areaSqft: number;
  ceilingHeightFt: number;
  hasPurifier: boolean;
  ach: number;
  isDark: boolean;
  paused: boolean;
  ventilationType?: string;
  hasExhaust?: boolean;
  smokePresent?: boolean;
}) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={paused ? "never" : "always"}
      camera={{ position: [4.3, 3.3, 4.5], fov: 36 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <RoomScene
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
    </Canvas>
  );
}
