import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyTrack } from "@/lib/spotify";

type SpotifyPlaylistTracks = {
  items: Array<{ track: SpotifyTrack | null }>;
};

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireSpotifySession();
    const { id } = await context.params;
    const data = await spotifyApiFetch<SpotifyPlaylistTracks>(
      session,
      `/playlists/${encodeURIComponent(id)}/tracks?limit=100`,
    );

    const tracks = (data?.items ?? [])
      .map((item) => item.track)
      .filter((track): track is SpotifyTrack => track !== null);

    return NextResponse.json({ found: true, tracks, truncated: tracks.length >= 100 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load playlist tracks";
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}