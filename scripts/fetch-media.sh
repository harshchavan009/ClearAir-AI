#!/usr/bin/env bash
set -euo pipefail

# Optional script to populate ambient background video loops into frontend/public/media/.
# The application defaults cleanly to crisp WebP/AVIF still posters when videos are absent.
# Licensed sources (Mixkit Free Stock Video License):
# - bg-good: https://mixkit.co/free-stock-video/white-clouds-moving-across-a-blue-sky-26108/
# - bg-moderate: https://mixkit.co/free-stock-video/city-buildings-at-night-aerial-49845/
# - bg-poor: https://mixkit.co/free-stock-video/night-traffic-lights-through-the-fog-9678/
# - bg-severe: https://mixkit.co/free-stock-video/skyline-of-san-francisco-on-a-foggy-night-46194/

MEDIA_DIR="$(cd "$(dirname "$0")/.." && pwd)/frontend/public/media"
mkdir -p "$MEDIA_DIR"

get_url() {
  case "$1" in
    bg-good) echo "https://assets.mixkit.co/videos/26108/26108-720.mp4" ;;
    bg-moderate) echo "https://assets.mixkit.co/videos/49845/49845-720.mp4" ;;
    bg-poor) echo "https://assets.mixkit.co/videos/9678/9678-720.mp4" ;;
    bg-severe) echo "https://assets.mixkit.co/videos/46194/46194-720.mp4" ;;
    *) return 1 ;;
  esac
}

echo "[fetch-media] Target directory: $MEDIA_DIR"
for key in bg-good bg-moderate bg-poor bg-severe; do
  target="$MEDIA_DIR/${key}.mp4"
  if [ -f "$target" ]; then
    echo "[fetch-media] $key.mp4 already present; skipping"
    continue
  fi
  url="$(get_url "$key")"
  echo "[fetch-media] Attempting download of $key.mp4 from $url"
  if ! curl -fsSL --retry 2 --max-time 30 -o "$target.tmp" "$url"; then
    rm -f "$target.tmp"
    echo "[fetch-media] Note: direct download skipped or unavailable for $key; app uses bundled still posters."
  else
    mv "$target.tmp" "$target"
    echo "[fetch-media] Saved $key.mp4"
  fi
done
echo "[fetch-media] Done."
