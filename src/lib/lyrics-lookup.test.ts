import { describe, expect, it } from "vitest";

import type { SpotifyTrack } from "./spotify";
import { buildLyricsLookup } from "./lyrics-lookup";

function makeTrack(overrides: Partial<SpotifyTrack> = {}): SpotifyTrack {
  return {
    id: "track-1",
    uri: "spotify:track:track-1",
    name: "夏の肖像",
    duration_ms: 325_787,
    album: {
      name: "幻燈",
      images: [],
    },
    artists: [{ id: "artist-1", name: "ヨルシカ" }],
    ...overrides,
  };
}

describe("buildLyricsLookup", () => {
  it("keeps the same lookup identity when Spotify returns a fresh object for the same track", () => {
    const first = buildLyricsLookup(makeTrack(), "ヨルシカ");
    const nextPoll = buildLyricsLookup(makeTrack(), "ヨルシカ");

    expect(nextPoll?.key).toBe(first?.key);
    expect(nextPoll).toEqual(first);
  });

  it("changes lookup identity when the playable track changes", () => {
    const current = buildLyricsLookup(makeTrack(), "ヨルシカ");
    const nextTrack = buildLyricsLookup(makeTrack({ id: "track-2", name: "春泥棒" }), "ヨルシカ");

    expect(nextTrack?.key).not.toBe(current?.key);
  });

  it("does not build a lookup without a track or artist", () => {
    expect(buildLyricsLookup(null, "ヨルシカ")).toBeNull();
    expect(buildLyricsLookup(makeTrack(), "")).toBeNull();
  });
});
