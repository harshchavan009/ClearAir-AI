import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const src = path.join(root, "node_modules", "maplibre-gl", "dist", "maplibre-gl-csp-worker.js");
const dest = path.join(root, "public", "maplibre-gl-worker.mjs");

try {
  if (fs.existsSync(src)) {
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.copyFileSync(src, dest);
    console.log("[copy_maplibre_worker] Synced public/maplibre-gl-worker.mjs");
  }
} catch (err) {
  console.warn("[copy_maplibre_worker] Could not copy worker:", err instanceof Error ? err.message : String(err));
}
