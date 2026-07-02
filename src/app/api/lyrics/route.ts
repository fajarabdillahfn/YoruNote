import { NextRequest, NextResponse } from "next/server";

import { resolveLyrics } from "@/lib/lyrics";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const artist = request.nextUrl.searchParams.get("artist") ?? "";
  const track = request.nextUrl.searchParams.get("track") ?? "";
  const album = request.nextUrl.searchParams.get("album") ?? undefined;
  const durationMs = Number(request.nextUrl.searchParams.get("durationMs") ?? "");
  const durationSeconds = Number.isFinite(durationMs) ? durationMs / 1000 : undefined;

  const lyrics = await resolveLyrics({
    artist,
    track,
    album,
    durationSeconds,
  });

  if (!lyrics) {
    return NextResponse.json(
      { found: false, message: "No lyrics found for this track yet." },
      { status: 404 },
    );
  }

  return NextResponse.json({ found: true, lyrics });
}