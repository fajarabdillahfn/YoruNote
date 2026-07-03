import { createHash, randomBytes } from "node:crypto";

export const SPOTIFY_SESSION_COOKIE = "yorunote_spotify_session";
export const SPOTIFY_STATE_COOKIE = "yorunote_spotify_state";
export const SPOTIFY_VERIFIER_COOKIE = "yorunote_spotify_verifier";

export const SPOTIFY_SCOPES = [
  "streaming",
  "user-read-email",
  "user-read-private",
  "user-read-currently-playing",
  "user-read-playback-state",
  "user-modify-playback-state",
  "user-read-recently-played",
  "user-library-read",
  "user-library-modify",
  "user-top-read",
  "playlist-read-private",
];

export type SpotifySession = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};

export type SpotifyTokenResponse = {
  access_token: string;
  refresh_token?: string;
  expires_in: number;
};

export type SpotifyImage = {
  url: string;
  width: number | null;
  height: number | null;
};

export type SpotifyTrack = {
  id: string;
  uri: string;
  name: string;
  duration_ms: number;
  album: {
    name: string;
    images: SpotifyImage[];
  };
  artists: Array<{
    id: string;
    name: string;
  }>;
};

export type SpotifyPlaybackState = {
  is_playing: boolean;
  progress_ms: number | null;
  item: SpotifyTrack | null;
};

export type SpotifyDevice = {
  id: string;
  name: string;
  type: string;
  is_active: boolean;
  volume_percent: number | null;
};

export type SpotifyPlaylist = {
  id: string;
  uri: string;
  name: string;
  images: SpotifyImage[];
  owner: { display_name?: string };
  tracks: { total: number };
};

export type SpotifyPlaylistsResponse = {
  items: SpotifyPlaylist[];
};

export const spotifySessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 60 * 24 * 30,
};

export const spotifyTransientCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: 60 * 10,
};

export function encodeSpotifySession(session: SpotifySession): string {
  return Buffer.from(JSON.stringify(session), "utf8").toString("base64url");
}

export function decodeSpotifySession(value: string | undefined): SpotifySession | null {
  if (!value) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(value, "base64url").toString("utf8")) as Partial<SpotifySession>;

    if (
      typeof parsed.accessToken !== "string" ||
      typeof parsed.refreshToken !== "string" ||
      typeof parsed.expiresAt !== "number"
    ) {
      return null;
    }

    return {
      accessToken: parsed.accessToken,
      refreshToken: parsed.refreshToken,
      expiresAt: parsed.expiresAt,
    };
  } catch {
    return null;
  }
}

export function shouldRefreshSession(session: SpotifySession, now = Date.now()): boolean {
  return session.expiresAt - now <= 60_000;
}

export function getSpotifyClientId(): string {
  const clientId = process.env.SPOTIFY_CLIENT_ID;

  if (!clientId) {
    throw new Error("Missing SPOTIFY_CLIENT_ID");
  }

  return clientId;
}

const UNSAFE_ORIGINS = new Set(["http://0.0.0.0:3000", "http://[::]:3000"]);

export function getAppUrl(origin?: string | null): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) {
    return fromEnv.replace(/\/+$/, "");
  }
  if (origin && !UNSAFE_ORIGINS.has(origin)) {
    return origin.replace(/\/+$/, "");
  }
  return "http://127.0.0.1:3000";
}

export function getSpotifyRedirectUri(origin?: string | null): string {
  return `${getAppUrl(origin)}/api/auth/spotify/callback`;
}

export function createRandomToken(byteLength = 32): string {
  return randomBytes(byteLength).toString("base64url");
}

export function createPkceChallenge(verifier: string): string {
  return createHash("sha256").update(verifier).digest("base64url");
}

export function createSpotifyAuthorizeUrl(params: {
  clientId: string;
  redirectUri: string;
  verifier: string;
  state: string;
}): URL {
  const url = new URL("https://accounts.spotify.com/authorize");
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", params.clientId);
  url.searchParams.set("scope", SPOTIFY_SCOPES.join(" "));
  url.searchParams.set("redirect_uri", params.redirectUri);
  url.searchParams.set("state", params.state);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("code_challenge", createPkceChallenge(params.verifier));

  return url;
}

export async function exchangeSpotifyCode(params: {
  code: string;
  verifier: string;
  redirectUri: string;
}): Promise<SpotifySession> {
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code: params.code,
      redirect_uri: params.redirectUri,
      client_id: getSpotifyClientId(),
      code_verifier: params.verifier,
    }),
  });

  if (!response.ok) {
    throw new Error("Spotify token exchange failed");
  }

  const token = (await response.json()) as SpotifyTokenResponse;

  if (!token.refresh_token) {
    throw new Error("Spotify did not return a refresh token");
  }

  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token,
    expiresAt: Date.now() + token.expires_in * 1000,
  };
}

export async function refreshSpotifySession(session: SpotifySession): Promise<SpotifySession> {
  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: session.refreshToken,
      client_id: getSpotifyClientId(),
    }),
  });

  if (!response.ok) {
    throw new Error("Spotify token refresh failed");
  }

  const token = (await response.json()) as SpotifyTokenResponse;

  return {
    accessToken: token.access_token,
    refreshToken: token.refresh_token ?? session.refreshToken,
    expiresAt: Date.now() + token.expires_in * 1000,
  };
}

export async function spotifyApiFetch<T>(
  session: SpotifySession,
  path: string,
  init?: RequestInit,
): Promise<T | null> {
  const response = await fetch(`https://api.spotify.com/v1${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${session.accessToken}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
  });

  if (response.status === 204) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Spotify API request failed: ${response.status}`);
  }

  return (await response.json()) as T;
}
