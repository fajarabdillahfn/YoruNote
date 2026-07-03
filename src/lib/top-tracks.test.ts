import { describe, expect, it } from "vitest";

import type { SpotifyTrack } from "./spotify";
import { filterYorushika } from "./top-tracks";

function makeTrack(artistName: string, overrides: Partial<SpotifyTrack> = {}): SpotifyTrack {
  return {
    id: `id-${artistName}`,
    uri: `spotify:track:id-${artistName}`,
    name: `Track by ${artistName}`,
    duration_ms: 200_000,
    album: { name: "Album", images: [] },
    artists: [{ id: `a-${artistName}`, name: artistName }],
    ...overrides,
  };
}

describe("filterYorushika", () => {
  it("keeps tracks whose primary artist matches a Yorushika alias", () => {
    const tracks = [makeTrack("ヨルシカ"), makeTrack("YOASOBI"), makeTrack("Yorushika")];
    const result = filterYorushika(tracks);
    expect(result).toHaveLength(2);
    expect(result.map((t) => t.artists[0].name)).toEqual(["ヨルシカ", "Yorushika"]);
  });

  it("returns empty array when no tracks match", () => {
    expect(filterYorushika([makeTrack("YOASOBI"), makeTrack("Ado")])).toEqual([]);
  });

  it("returns empty array for empty input", () => {
    expect(filterYorushika([])).toEqual([]);
  });

  it("skips tracks with no primary artist", () => {
    const track = { ...makeTrack("ヨルシカ"), artists: [] };
    expect(filterYorushika([track])).toEqual([]);
  });
});