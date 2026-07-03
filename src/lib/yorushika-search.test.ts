import { describe, expect, it } from "vitest";

import type { SpotifyTrack } from "./spotify";
import { findStoredSong } from "./yorushika-store";
import {
  buildSearchQuery,
  isYorushikaTrack,
  matchesLyricsStore,
} from "./yorushika-search";

function makeTrack(overrides: Partial<SpotifyTrack> = {}): SpotifyTrack {
  return {
    id: "track-1",
    uri: "spotify:track:track-1",
    name: "だから僕は音楽を辞めた",
    duration_ms: 240_000,
    album: { name: "だから僕は音楽を辞めた", images: [] },
    artists: [{ id: "artist-1", name: "ヨルシカ" }],
    ...overrides,
  };
}

describe("buildSearchQuery", () => {
  it("includes both artist aliases when no input is given", () => {
    expect(buildSearchQuery("")).toBe("artist:ヨルシカ OR artist:Yorushika");
  });

  it("appends user input after the artist filter", () => {
    expect(buildSearchQuery("花に亡霊")).toBe(
      "artist:ヨルシカ OR artist:Yorushika 花に亡霊",
    );
  });

  it("escapes special characters in user input", () => {
    expect(buildSearchQuery(`"quoted"`)).toBe(
      'artist:ヨルシカ OR artist:Yorushika \\"quoted\\"',
    );
  });

  it("trims whitespace around user input", () => {
    expect(buildSearchQuery("  hello  ")).toBe(
      "artist:ヨルシカ OR artist:Yorushika hello",
    );
  });
});

describe("isYorushikaTrack", () => {
  it("returns true when the primary artist matches", () => {
    expect(isYorushikaTrack(makeTrack())).toBe(true);
  });

  it("returns true when the primary artist matches by romanization", () => {
    expect(isYorushikaTrack(makeTrack({ artists: [{ id: "x", name: "Yorushika" }] }))).toBe(true);
  });

  it("returns false for unrelated artists", () => {
    expect(isYorushikaTrack(makeTrack({ artists: [{ id: "x", name: "YOASOBI" }] }))).toBe(false);
  });
});

describe("matchesLyricsStore", () => {
  it("returns true when the track is in the JSON store", () => {
    const song = findStoredSong({ track: "夏の肖像", album: "幻燈" });
    expect(song).toBeDefined();
    const track = makeTrack({ name: "夏の肖像", album: { name: "幻燈", images: [] } });
    expect(matchesLyricsStore(track, "幻燈")).toBe(true);
  });

  it("returns false for a track not in the store", () => {
    const track = makeTrack({ name: "Unknown Song" });
    expect(matchesLyricsStore(track, "幻燈")).toBe(false);
  });
});