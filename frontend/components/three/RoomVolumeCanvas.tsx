"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import { createParticleSeeds, getScenePalette } from "@/lib/three-utils";

const PARTICLE_COUNT = 120;

function BedroomFurniture({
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
  const headboardColor = isDark ? "#3B4450" : "#5F6A78";
  const mattressColor = isDark ? "#CFD6DE" : "#F6F4EE";
  const blanketColor = accent;
  const pillowColor = isDark ? "#DCE3EB" : "#FAF9F5";
  const rugColor = isDark ? "#28303A" : "#D8D1C4";
  const wardrobeColor = isDark ? "#2F3742" : "#DDD6C7";

  const isBedRoom = roomKey === "bedroom" || roomKey === "childrens_room" || !roomKey;

  if (!isBedRoom) {
    // Clean room-type secondary layout for Study / Living / Kitchen selections
    return (
      <group>
        <mesh position={[0, 0.014, 0.1]} receiveShadow>
          <boxGeometry args={[width * 0.56, 0.02, depth * 0.48]} />
          <meshStandardMaterial color={rugColor} roughness={0.95} />
        </mesh>
        <mesh position={[-width * 0.12, 0.24, -depth * 0.18]}>
          <boxGeometry args={[1.35, 0.44, 0.72]} />
          <meshStandardMaterial color={headboardColor} roughness={0.75} />
        </mesh>
        <mesh position={[-width * 0.12, 0.52, -depth * 0.36]}>
          <boxGeometry args={[1.35, 0.36, 0.14]} />
          <meshStandardMaterial color={wood} roughness={0.7} />
        </mesh>
        <mesh position={[width * 0.16, 0.34, 0.1]}>
          <boxGeometry args={[0.72, 0.05, 0.48]} />
          <meshStandardMaterial color={woodDark} roughness={0.55} />
        </mesh>
      </group>
    );
  }

  // Clamp furniture footprints cleanly inside room bounds
  const bedW = Math.min(1.38, width * 0.44);
  const bedD = Math.min(1.88, depth * 0.62);
  const bedX = -width * 0.08;
  const bedZ = -depth * 0.5 + bedD * 0.5 + 0.12;
  const tableX = bedX + bedW * 0.5 + 0.30;
  const tableZ = -depth * 0.5 + 0.24;
  const wardrobeX = -width * 0.5 + 0.27;
  const wardrobeZ = -depth * 0.18;
  const wardrobeH = Math.min(wallH * 0.74, 1.56);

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
        <meshStandardMaterial color={headboardColor} roughness={0.75} />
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
        <meshStandardMaterial color={mattressColor} roughness={0.88} />
      </mesh>

      {/* Duvet Cover + Crisp Folded Sheet Cuff */}
      <mesh position={[bedX, 0.34, bedZ + bedD * 0.16]}>
        <boxGeometry args={[bedW + 0.02, 0.16, bedD * 0.66]} />
        <meshStandardMaterial color={blanketColor} roughness={0.82} />
      </mesh>
      <mesh position={[bedX, 0.405, bedZ - bedD * 0.13]}>
        <boxGeometry args={[bedW + 0.03, 0.055, 0.18]} />
        <meshStandardMaterial color={pillowColor} roughness={0.85} />
      </mesh>

      {/* Two Angled Sleeping Pillows */}
      <mesh position={[bedX - bedW * 0.23, 0.45, bedZ - bedD * 0.34]} rotation={[0.26, 0, 0]}>
        <boxGeometry args={[bedW * 0.40, 0.10, 0.28]} />
        <meshStandardMaterial color={pillowColor} roughness={0.86} />
      </mesh>
      <mesh position={[bedX + bedW * 0.23, 0.45, bedZ - bedD * 0.34]} rotation={[0.26, 0, 0]}>
        <boxGeometry args={[bedW * 0.40, 0.10, 0.28]} />
        <meshStandardMaterial color={pillowColor} roughness={0.86} />
      </mesh>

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
          {/* Lamp Base & Warm Emissive Shade */}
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

      {/* Wardrobe / Dresser Against Left Wall */}
      <group position={[wardrobeX, wardrobeH * 0.5 + 0.02, wardrobeZ]}>
        <mesh>
          <boxGeometry args={[0.42, wardrobeH, 0.84]} />
          <meshStandardMaterial color={wardrobeColor} roughness={0.78} />
        </mesh>
        {/* Vertical Split Door Reveal & Metallic Pulls */}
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

function BedroomScene({
  roomKey,
  areaSqft,
  ceilingHeightFt,
  hasPurifier,
  ach,
  isDark,
  paused,
}: {
  roomKey: string;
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
  const seeds = useMemo(() => createParticleSeeds(PARTICLE_COUNT, 4.0, 2.2, 3.2), []);

  const width = Math.min(5.0, Math.max(2.9, Math.sqrt(Math.max(60, areaSqft)) * 0.27));
  const depth = width * 0.82;
  const wallH = Math.min(2.9, Math.max(1.65, ceilingHeightFt * 0.21));
  const circulationSpeed = hasPurifier ? 0.55 + Math.min(2.3, ach * 0.26) : 0.20;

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
        // Spiraling clean-air plume rising out of purifier across sleeping breathing zone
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
        // Slow stagnant ambient PM2.5 drift from window across bed height
        const drift = t * 0.22 + s.phase;
        const px = Math.cos(drift) * (width * 0.36);
        const pz = Math.sin(drift * 0.85) * (depth * 0.34);
        const py = 0.45 + (((s.y + 1.2) / 2.4) * (wallH - 0.75));
        dummy.position.set(px, py, pz);
        dummy.scale.setScalar(0.044);
      }
      dummy.updateMatrix();
      meshRef.current.setMatrixAt(i, dummy.matrix);
    }
    meshRef.current.instanceMatrix.needsUpdate = true;
  });

  // Outer dashed ceiling-height bounding wireframe corners
  const ceilingBoxGeo = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(width, wallH, depth)), [width, wallH, depth]);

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
      {/* Baseboards */}
      <mesh position={[0, 0.06, -depth * 0.5 + 0.012]}>
        <boxGeometry args={[width, 0.12, 0.025]} />
        <meshStandardMaterial color={baseboard} roughness={0.75} />
      </mesh>
      <mesh position={[-width * 0.5 + 0.012, 0.06, 0]}>
        <boxGeometry args={[0.025, 0.12, depth]} />
        <meshStandardMaterial color={baseboard} roughness={0.75} />
      </mesh>
      {/* Wall Top Coping Caps */}
      <mesh position={[0, wallH + 0.015, -depth * 0.5 - 0.04]}>
        <boxGeometry args={[width + 0.18, 0.03, 0.10]} />
        <meshStandardMaterial color={wallTrimTop} roughness={0.65} />
      </mesh>
      <mesh position={[-width * 0.5 - 0.04, wallH + 0.015, 0]}>
        <boxGeometry args={[0.10, 0.03, depth + 0.10]} />
        <meshStandardMaterial color={wallTrimTop} roughness={0.65} />
      </mesh>

      {/* Framed Double-Pane Window on Back Wall (Right Zone) */}
      <group position={[width * 0.25, wallH * 0.56, -depth * 0.5 + 0.01]}>
        <mesh>
          <boxGeometry args={[Math.min(1.06, width * 0.30), Math.min(0.92, wallH * 0.44), 0.045]} />
          <meshStandardMaterial color={windowFrame} roughness={0.55} />
        </mesh>
        <mesh position={[0, 0, 0.025]}>
          <planeGeometry args={[Math.min(0.94, width * 0.26), Math.min(0.80, wallH * 0.38)]} />
          <meshStandardMaterial color={glassTint} emissive={glassTint} emissiveIntensity={isDark ? 0.15 : 0.28} transparent opacity={0.78} roughness={0.18} metalness={0.1} />
        </mesh>
        {/* Window Mullion Cross & Interior Sill */}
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

      {/* Interior Doorway Leaf & Lever Handle on Left Wall (Front Zone) */}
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

      {/* Bedroom Furniture */}
      <BedroomFurniture roomKey={roomKey} width={width} depth={depth} wallH={wallH} isDark={isDark} accent={palette.accent} />

      {/* HEPA Tower Purifier Unit & Intake/Clean-Air Halo */}
      {hasPurifier ? (
        <group position={[purX, 0.38, purZ]}>
          <mesh>
            <cylinderGeometry args={[0.17, 0.19, 0.74, 24]} />
            <meshStandardMaterial color={isDark ? "#2D3642" : "#ECEAE4"} roughness={0.38} />
          </mesh>
          {/* Perforated Intake Collar */}
          <mesh position={[0, -0.18, 0]}>
            <cylinderGeometry args={[0.185, 0.192, 0.22, 24]} />
            <meshStandardMaterial color={isDark ? "#1B2128" : "#3E4752"} roughness={0.65} />
          </mesh>
          {/* Top Clean-Air Outlet & Illuminated Ring */}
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
          <meshBasicMaterial color={palette.particulate} transparent opacity={0.45} side={THREE.DoubleSide} />
        </mesh>
      )}

      {/* Animated Airflow / Particulate Stream */}
      <instancedMesh ref={meshRef} args={[undefined, undefined, PARTICLE_COUNT]}>
        <sphereGeometry args={[1, 8, 8]} />
        <meshStandardMaterial
          color={hasPurifier ? palette.cleanAir : "#C47D18"}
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
}: {
  roomKey?: string;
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
      camera={{ position: [4.3, 3.3, 4.5], fov: 36 }}
      gl={{ antialias: true, preserveDrawingBuffer: true, powerPreference: "low-power" }}
    >
      <BedroomScene
        roomKey={roomKey}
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
