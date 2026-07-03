import { describe, expect, it } from "vitest";

import { buildProductionSeed } from "./production-content-import";
import type { YorushikaStore } from "./yorushika-store";

describe("buildProductionSeed", () => {
  it("maps the local lyrics store into production seed records", () => {
    const seed = buildProductionSeed({
      artist: "Yorushika",
      artistAliases: ["YORUSHIKA"],
      songs: [
        {
          spotifyId: "spotify-track",
          title: "Song",
          titleRomaji: "Songu",
          titleEnglish: "Song",
          titleAliases: ["Alias"],
          album: "Album",
          lyrics: "first\n\nsecond",
          syncedLyrics: "[00:01.000] first\n[00:03.500] second",
        },
      ],
    } satisfies YorushikaStore);

    expect(seed.artist).toEqual({
      name: "Yorushika",
      aliases: ["YORUSHIKA"],
    });
    expect(seed.songs[0]).toMatchObject({
      spotifyId: "spotify-track",
      title: "Song",
      titleRomaji: "Songu",
      titleEnglish: "Song",
      titleAliases: ["Alias"],
      album: "Album",
      contentStatus: "published",
    });
    expect(seed.songs[0].lines).toEqual([
      { lineIndex: 0, japanese: "first", romaji: null, startMs: 1000, endMs: 3500 },
      { lineIndex: 1, japanese: "", romaji: null, startMs: null, endMs: null },
      { lineIndex: 2, japanese: "second", romaji: null, startMs: 3500, endMs: null },
    ]);
  });

  it("creates a stable provider id when Spotify id is missing", () => {
    const seed = buildProductionSeed({
      artist: "Yorushika",
      artistAliases: [],
      songs: [
        {
          spotifyId: null,
          title: "Song",
          titleAliases: [],
          album: "Album",
          lyrics: "line",
        },
      ],
    });

    expect(seed.songs[0].lyricSource.providerId).toBe("Yorushika:Album:Song");
  });
});
