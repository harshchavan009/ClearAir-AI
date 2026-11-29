import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import mediaManifest from "@/lib/media-manifest.json";

const VIDEO_KEYS = ["bg-good", "bg-moderate", "bg-poor", "bg-severe"] as const;

export async function GET() {
  const mediaDir = path.join(process.cwd(), "public", "media");
  const available: Record<string, boolean> = {};
  const local: Record<string, boolean> = {};
  for (const key of VIDEO_KEYS) {
    const hasLocal =
      fs.existsSync(path.join(mediaDir, `${key}.webm`)) ||
      fs.existsSync(path.join(mediaDir, `${key}.mp4`));
    const entry = mediaManifest[key] as { cdnMp4?: string };
    local[key] = hasLocal;
    available[key] = hasLocal || Boolean(entry?.cdnMp4);
  }
  return NextResponse.json({ videos: available, local }, { status: 200 });
}
