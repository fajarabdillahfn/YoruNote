import { NextRequest, NextResponse } from "next/server";

import { requireSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch } from "@/lib/spotify";
import { parseIds } from "@/lib/library";

async function mutate(method: "PUT" | "DELETE", request: NextRequest) {
  try {
    const session = await requireSpotifySession();
    const ids = parseIds(request.nextUrl.searchParams.get("ids"));

    if (ids.length === 0) {
      return NextResponse.json({ message: "ids required" }, { status: 400 });
    }

    await spotifyApiFetch(session, `/me/tracks?ids=${ids.join(",")}`, { method });

    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unable to update library";
    if (message.includes("403")) {
      return NextResponse.json(
        { message: "Library permissions required. Re-authorize Spotify." },
        { status: 403 },
      );
    }
    const status = message.includes("Not connected") ? 401 : 502;
    return NextResponse.json({ message }, { status });
  }
}

export async function PUT(request: NextRequest) {
  return mutate("PUT", request);
}

export async function DELETE(request: NextRequest) {
  return mutate("DELETE", request);
}