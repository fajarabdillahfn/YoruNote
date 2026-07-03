import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyTrack } from "@/lib/spotify";
import { filterYorushika } from "@/lib/top-tracks";

type SpotifyTopTracks = { items: SpotifyTrack[] };

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const data = await spotifyApiFetch<SpotifyTopTracks>(
      session,
      "/me/top/tracks?time_range=long_term&limit=50",
    );

    return NextResponse.json({
      found: true,
      items: filterYorushika(data?.items ?? []),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load top tracks";
    if (message.includes("403") || message.includes("INSUFFICIENT_SCOPE")) {
      return NextResponse.json(
        { found: false, scopeRequired: true, message: "Re-authorize to see your top tracks." },
        { status: 200 },
      );
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ found: false, message }, { status });
  }
}