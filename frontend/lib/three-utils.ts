/** Pure deterministic helpers for procedural 3D atmospheric scenes (Clear Sky neutral & AQI tokens). */

export function hashUnit(index: number, salt: number): number {
  const x = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function getScenePalette(isDark: boolean, aqiBand: "good" | "moderate" | "poor" | "severe") {
  const bandColors: Record<"good" | "moderate" | "poor" | "severe", string> = {
    good: isDark ? "#4FA879" : "#1D683F",
    moderate: isDark ? "#E0A04A" : "#9E6418",
    poor: isDark ? "#E38444" : "#B4551A",
    severe: isDark ? "#E0736B" : "#A33730",
  };
  return {
    accent: isDark ? "#6FA8D6" : "#1F5F8B",
    bg: isDark ? "#151A1F" : "#E9E6DF",
    surface: isDark ? "#1B2128" : "#DFDBD2",
    building: isDark ? "#2D353F" : "#BDB7A8",
    buildingEdge: isDark ? "#424D5B" : "#8F897B",
    cleanAir: isDark ? "#6FA8D6" : "#1F5F8B",
    grid: isDark ? "#2A323B" : "#C9C3B6",
    particulate: bandColors[aqiBand],
  };
}

export interface ParticleSeed {
  x: number;
  y: number;
  z: number;
  scale: number;
  phase: number;
}

export function createParticleSeeds(count: number, spreadX: number, spreadY: number, spreadZ: number): ParticleSeed[] {
  const out: ParticleSeed[] = [];
  for (let i = 0; i < count; i += 1) {
    out.push({
      x: (hashUnit(i, 1) - 0.5) * spreadX,
      y: (hashUnit(i, 2) - 0.5) * spreadY,
      z: (hashUnit(i, 3) - 0.5) * spreadZ,
      scale: 0.5 + hashUnit(i, 4) * 0.9,
      phase: hashUnit(i, 5) * Math.PI * 2,
    });
  }
  return out;
}
