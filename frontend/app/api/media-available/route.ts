import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";

const VIDEO_KEYS = ["bg-good", "bg-moderate", "bg-poor", "bg-severe"] as const;

export async function GET() {
  const mediaDir = path.join(process.cwd(), "public", "media");
  const available: Record<string, boolean> = {};
  for (const key of VIDEO_KEYS) {
    available[key] =
      fs.existsSync(path.join(mediaDir, `${key}.webm`)) ||
      fs.existsSync(path.join(mediaDir, `${key}.mp4`));
  }
  return NextResponse.json({ videos: available }, { status: 200 });
}
