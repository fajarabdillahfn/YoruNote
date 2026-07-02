import { NextResponse } from "next/server";

import { getValidSpotifySession } from "@/lib/spotify-server";
import { spotifyApiFetch } from "@/lib/spotify";

type SpotifyProfile = {
  display_name: string | null;
  email?: string;
  images?: Array<{ url: string }>;
};

export async function GET() {
  const session = await getValidSpotifySession();

  if (!session) {
    return NextResponse.json({ connected: false });
  }

  try {
    const profile = await spotifyApiFetch<SpotifyProfile>(session, "/me");

    return NextResponse.json({
      connected: true,
      profile: profile
        ? {
            displayName: profile.display_name,
            imageUrl: profile.images?.[0]?.url ?? null,
          }
        : null,
    });
  } catch {
    return NextResponse.json({ connected: false }, { status: 401 });
  }
}
