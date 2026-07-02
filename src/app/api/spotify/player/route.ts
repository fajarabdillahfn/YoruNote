import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyPlaybackState } from "@/lib/spotify";

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const playback = await spotifyApiFetch<SpotifyPlaybackState>(session, "/me/player");

    return NextResponse.json({
      connected: true,
      playback,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load Spotify playback";
    const status = message.includes("Not connected") ? 401 : 502;

    return NextResponse.json({ connected: false, message }, { status });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const body = (await request.json()) as {
      action?: "play" | "pause" | "next" | "previous" | "seek";
      positionMs?: number;
    };

    if (body.action === "play") {
      await spotifyApiFetch(session, "/me/player/play", { method: "PUT" });
    } else if (body.action === "pause") {
      await spotifyApiFetch(session, "/me/player/pause", { method: "PUT" });
    } else if (body.action === "next") {
      await spotifyApiFetch(session, "/me/player/next", { method: "POST" });
    } else if (body.action === "previous") {
      await spotifyApiFetch(session, "/me/player/previous", { method: "POST" });
    } else if (body.action === "seek" && typeof body.positionMs === "number") {
      await spotifyApiFetch(session, `/me/player/seek?position_ms=${Math.max(0, body.positionMs)}`, {
        method: "PUT",
      });
    } else {
      return NextResponse.json({ message: "Unsupported player action" }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to control Spotify playback";
    const status = message.includes("Not connected") ? 401 : 502;

    return NextResponse.json({ message }, { status });
  }
}
