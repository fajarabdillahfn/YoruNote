import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyPlaylistsResponse } from "@/lib/spotify";

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const data = await spotifyApiFetch<SpotifyPlaylistsResponse>(session, "/me/playlists?limit=50");

    return NextResponse.json({
      found: true,
      playlists: data?.items ?? [],
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load playlists";
    if (message.includes("403")) {
      return NextResponse.json(
        { found: false, scopeRequired: true, message: "Re-authorize to see your playlists." },
        { status: 200 },
      );
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ found: false, message }, { status });
  }
}