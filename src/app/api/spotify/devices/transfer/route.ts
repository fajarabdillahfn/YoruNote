import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch } from "@/lib/spotify";

export async function PUT(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const body = (await request.json()) as { deviceId?: string };

    if (!body.deviceId) {
      return NextResponse.json({ message: "deviceId required" }, { status: 400 });
    }

    await spotifyApiFetch(session, "/me/player", {
      method: "PUT",
      body: JSON.stringify({
        device_ids: [body.deviceId],
        play: true,
      }),
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to transfer playback";
    if (message.includes("404")) {
      return NextResponse.json(
        { message: "No active Spotify device found. Open Spotify on a device first." },
        { status: 404 },
      );
    }
    if (message.includes("403")) {
      return NextResponse.json(
        { message: "Premium required to switch devices." },
        { status: 403 },
      );
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}