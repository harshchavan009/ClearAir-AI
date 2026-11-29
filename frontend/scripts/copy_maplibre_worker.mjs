import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const candidates = [
  path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-worker.mjs"),
  path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-csp-worker.js"),
];
const src = candidates.find((p) => fs.existsSync(p));
const dest = path.join(root, "public", "maplibre-gl-worker.mjs");

try {
  if (src) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    console.log(`[copy_maplibre_worker] Synced public/maplibre-gl-worker.mjs from ${path.basename(src)}`);
  } else {
    console.warn("[copy_maplibre_worker] Worker source not found under node_modules/maplibre-gl/dist");
  }
} catch (err) {
  console.warn("[copy_maplibre_worker] Could not copy worker:", err instanceof Error ? err.message : String(err));
}
