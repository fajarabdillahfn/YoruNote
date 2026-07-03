import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch } from "@/lib/spotify";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const body = (await request.json()) as { uri?: string };

    if (!body.uri) {
      return NextResponse.json({ message: "uri required" }, { status: 400 });
    }

    await spotifyApiFetch(session, `/me/player/queue?uri=${encodeURIComponent(body.uri)}`, {
      method: "POST",
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to add to queue";
    if (message.includes("404")) {
      return NextResponse.json(
        { message: "No active Spotify device. Start playback first." },
        { status: 404 },
      );
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}