import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch } from "@/lib/spotify";
import { parseIds } from "@/lib/library";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const ids = parseIds(request.nextUrl.searchParams.get("ids"));

    if (ids.length === 0) {
      return NextResponse.json({ saved: [] });
    }

    const saved = await spotifyApiFetch<boolean[]>(
      session,
      `/me/tracks/contains?ids=${ids.join(",")}`,
    );

    return NextResponse.json({ saved: saved ?? [] });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to check library status";
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}