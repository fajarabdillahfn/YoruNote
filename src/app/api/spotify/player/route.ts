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

type PlayerAction =
  | "play"
  | "pause"
  | "next"
  | "previous"
  | "seek"
  | "play-track"
  | "play-context";

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const body = (await request.json()) as {
      action?: PlayerAction;
      positionMs?: number;
      uri?: string;
    };

    switch (body.action) {
      case "play":
        await spotifyApiFetch(session, "/me/player/play", { method: "PUT" });
        break;
      case "pause":
        await spotifyApiFetch(session, "/me/player/pause", { method: "PUT" });
        break;
      case "next":
        await spotifyApiFetch(session, "/me/player/next", { method: "POST" });
        break;
      case "previous":
        await spotifyApiFetch(session, "/me/player/previous", { method: "POST" });
        break;
      case "seek":
        if (typeof body.positionMs !== "number") {
          return NextResponse.json({ message: "positionMs required for seek" }, { status: 400 });
        }
        await spotifyApiFetch(session, `/me/player/seek?position_ms=${Math.max(0, body.positionMs)}`, {
          method: "PUT",
        });
        break;
      case "play-track":
        if (!body.uri) {
          return NextResponse.json({ message: "uri required for play-track" }, { status: 400 });
        }
        await spotifyApiFetch(session, "/me/player/play", {
          method: "PUT",
          body: JSON.stringify({ uris: [body.uri] }),
        });
        break;
      case "play-context":
        if (!body.uri) {
          return NextResponse.json({ message: "uri required for play-context" }, { status: 400 });
        }
        await spotifyApiFetch(session, "/me/player/play", {
          method: "PUT",
          body: JSON.stringify({ context_uri: body.uri }),
        });
        break;
      default:
        return NextResponse.json({ message: "Unsupported player action" }, { status: 400 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to control Spotify playback";
    const status = message.includes("Not connected") ? 401 : 502;

    return NextResponse.json({ message }, { status });
  }
}