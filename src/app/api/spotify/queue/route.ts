import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyTrack } from "@/lib/spotify";

type SpotifyQueue = {
  currently_playing: SpotifyTrack | null;
  queue: SpotifyTrack[];
};

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const data = await spotifyApiFetch<SpotifyQueue>(session, "/me/player/queue");

    if (data === null) {
      return NextResponse.json({ nowPlaying: null, upNext: [] });
    }

    return NextResponse.json({
      nowPlaying: data.currently_playing,
      upNext: data.queue,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load queue";
    const status = message.includes("Not connected") ? 401 : 404;
    return NextResponse.json({ message }, { status });
  }
}