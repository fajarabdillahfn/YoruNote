import { afterEach, describe, expect, it } from "vitest";

import {
  decodeSpotifySession,
  encodeSpotifySession,
  getAppUrl,
  shouldRefreshSession,
} from "./spotify";

const session = {
  accessToken: "access",
  refreshToken: "refresh",
  expiresAt: 1_800_000,
};

describe("Spotify session cookies", () => {
  it("round-trips an encoded session", () => {
    expect(decodeSpotifySession(encodeSpotifySession(session))).toEqual(session);
  });

  it("returns null for invalid session data", () => {
    expect(decodeSpotifySession("not-json")).toBeNull();
  });
});

describe("shouldRefreshSession", () => {
  it("refreshes sessions expiring within one minute", () => {
    expect(shouldRefreshSession({ ...session, expiresAt: 61_000 }, 500)).toBe(false);
    expect(shouldRefreshSession({ ...session, expiresAt: 60_000 }, 1_500)).toBe(true);
  });
});

describe("getAppUrl", () => {
  const originalEnv = process.env.NEXT_PUBLIC_APP_URL;

  afterEach(() => {
    if (originalEnv === undefined) {
      delete process.env.NEXT_PUBLIC_APP_URL;
    } else {
      process.env.NEXT_PUBLIC_APP_URL = originalEnv;
    }
  });

  it("prefers NEXT_PUBLIC_APP_URL", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";
    expect(getAppUrl("http://0.0.0.0:3000")).toBe("http://127.0.0.1:3000");
  });

  it("removes trailing slashes from NEXT_PUBLIC_APP_URL", () => {
    process.env.NEXT_PUBLIC_APP_URL = "https://example.com/";
    expect(getAppUrl("http://127.0.0.1:3000")).toBe("https://example.com");
  });

  it("rejects the 0.0.0.0 origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl("http://0.0.0.0:3000")).toBe("http://127.0.0.1:3000");
  });

  it("rejects the :: origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl("http://[::]:3000")).toBe("http://127.0.0.1:3000");
  });

  it("falls back to 127.0.0.1 when nothing usable is provided", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl()).toBe("http://127.0.0.1:3000");
  });
});
