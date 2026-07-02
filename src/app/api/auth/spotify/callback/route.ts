import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

import {
  encodeSpotifySession,
  exchangeSpotifyCode,
  getSpotifyRedirectUri,
  SPOTIFY_SESSION_COOKIE,
  SPOTIFY_STATE_COOKIE,
  SPOTIFY_VERIFIER_COOKIE,
  spotifySessionCookieOptions,
} from "@/lib/spotify";

export async function GET(request: NextRequest) {
  const cookieStore = await cookies();
  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const error = request.nextUrl.searchParams.get("error");
  const expectedState = cookieStore.get(SPOTIFY_STATE_COOKIE)?.value;
  const verifier = cookieStore.get(SPOTIFY_VERIFIER_COOKIE)?.value;
  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
  
  if (error || !code || !state || !expectedState || !verifier || state !== expectedState) {
    return NextResponse.redirect(new URL("/?spotify_error=auth_failed", appUrl));
  }

  try {
    const session = await exchangeSpotifyCode({
      code,
      verifier,
      redirectUri: getSpotifyRedirectUri(appUrl),
    });

    cookieStore.set(
      SPOTIFY_SESSION_COOKIE,
      encodeSpotifySession(session),
      spotifySessionCookieOptions,
    );
    cookieStore.delete(SPOTIFY_STATE_COOKIE);
    cookieStore.delete(SPOTIFY_VERIFIER_COOKIE);

    return NextResponse.redirect(new URL("/?connected=spotify", appUrl));
  } catch {
    return NextResponse.redirect(new URL("/?spotify_error=token_exchange_failed", appUrl));
  }
}
