import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyTrack } from "@/lib/spotify";
import {
  buildSearchQuery,
  enrichWithLyricsReady,
  isYorushikaTrack,
} from "@/lib/yorushika-search";

type SpotifySearchTracks = {
  tracks: { items: SpotifyTrack[] };
};

export async function GET(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const input = request.nextUrl.searchParams.get("q") ?? "";
    const limit = Math.min(20, Math.max(1, Number(request.nextUrl.searchParams.get("limit") ?? "20")));

    const q = buildSearchQuery(input);
    const path = `/search?type=track&limit=${limit}&q=${encodeURIComponent(q)}`;
    const data = await spotifyApiFetch<SpotifySearchTracks>(session, path);

    const items = enrichWithLyricsReady(
      data?.tracks.items.filter(isYorushikaTrack) ?? [],
    );

    return NextResponse.json({ found: true, items });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to search Yorushika catalog";
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ found: false, message }, { status });
  }
}