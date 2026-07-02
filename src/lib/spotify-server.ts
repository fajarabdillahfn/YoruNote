import { cookies } from "next/headers";

import {
  decodeSpotifySession,
  encodeSpotifySession,
  refreshSpotifySession,
  shouldRefreshSession,
  SPOTIFY_SESSION_COOKIE,
  spotifySessionCookieOptions,
  type SpotifySession,
} from "./spotify";

export async function getValidSpotifySession(): Promise<SpotifySession | null> {
  const cookieStore = await cookies();
  const session = decodeSpotifySession(cookieStore.get(SPOTIFY_SESSION_COOKIE)?.value);

  if (!session) {
    return null;
  }

  if (!shouldRefreshSession(session)) {
    return session;
  }

  const refreshedSession = await refreshSpotifySession(session);
  cookieStore.set(
    SPOTIFY_SESSION_COOKIE,
    encodeSpotifySession(refreshedSession),
    spotifySessionCookieOptions,
  );

  return refreshedSession;
}

export async function requireSpotifySession(): Promise<SpotifySession> {
  const session = await getValidSpotifySession();

  if (!session) {
    throw new Error("Not connected to Spotify");
  }

  return session;
}
