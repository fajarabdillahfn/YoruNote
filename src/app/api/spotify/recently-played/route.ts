import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyTrack } from "@/lib/spotify";

type SpotifyRecentlyPlayed = {
  items: Array<{
    track: SpotifyTrack;
    played_at: string;
  }>;
};

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const data = await spotifyApiFetch<SpotifyRecentlyPlayed>(
      session,
      "/me/player/recently-played?limit=50",
    );

    if (data === null) {
      return NextResponse.json({ found: true, items: [] });
    }

    return NextResponse.json({
      found: true,
      items: data.items.map((item) => ({ track: item.track, playedAt: item.played_at })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load recently played";
    if (message.includes("403") || message.includes("INSUFFICIENT_SCOPE")) {
      return NextResponse.json({ found: false, premiumRequired: true }, { status: 200 });
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ found: false, message }, { status });
  }
}