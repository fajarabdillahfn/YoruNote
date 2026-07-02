import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
  createRandomToken,
  createSpotifyAuthorizeUrl,
  getAppUrl,
  getSpotifyClientId,
  getSpotifyRedirectUri,
  SPOTIFY_STATE_COOKIE,
  SPOTIFY_VERIFIER_COOKIE,
  spotifyTransientCookieOptions,
} from "@/lib/spotify";

export async function GET(request: NextRequest) {
  const verifier = createRandomToken(64);
  const state = createRandomToken(24);
  const origin = getAppUrl(request.nextUrl.origin);
  const redirectUri = getSpotifyRedirectUri(origin);
  const authorizeUrl = createSpotifyAuthorizeUrl({
    clientId: getSpotifyClientId(),
    redirectUri,
    verifier,
    state,
  });

  const cookieStore = await cookies();
  cookieStore.set(SPOTIFY_VERIFIER_COOKIE, verifier, spotifyTransientCookieOptions);
  cookieStore.set(SPOTIFY_STATE_COOKIE, state, spotifyTransientCookieOptions);

  return NextResponse.redirect(authorizeUrl);
}
