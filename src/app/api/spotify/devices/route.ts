import { NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch, type SpotifyDevice } from "@/lib/spotify";

type SpotifyDevicesResponse = { devices: SpotifyDevice[] };

export async function GET() {
  try {
    const session = await requireSpotifySession();
    const data = await spotifyApiFetch<SpotifyDevicesResponse>(session, "/me/player/devices");

    return NextResponse.json({ devices: data?.devices ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to load devices";
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}