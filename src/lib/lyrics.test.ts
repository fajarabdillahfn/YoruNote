import { describe, expect, it, vi } from "vitest";

import { lrcToPlainLyrics, normalizeTrackTitle, resolveLyrics } from "./lyrics";
import * as romaji from "./romaji";
import * as yorushikaStore from "./yorushika-store";

vi.mock("./yorushika-store", () => ({
  isYorushikaArtist: vi.fn(),
  findStoredSong: vi.fn(),
}));
vi.mock("./romaji", () => ({
  toRomajiLines: vi.fn(async (lines: string[]) => lines.map(() => "mock-romaji")),
}));

describe("lrcToPlainLyrics", () => {
  it("strips LRC timestamps while preserving lyric lines", () => {
    const syncedLyrics = "[00:10.20] 雪の降る町で\n[00:13.00] Yuki no furu machi de";

    expect(lrcToPlainLyrics(syncedLyrics)).toBe(
      "雪の降る町で\nYuki no furu machi de",
    );
  });

  it("removes repeated timestamps on the same lyric line", () => {
    const syncedLyrics = "[00:10.20][00:12.40] 春泥棒";

    expect(lrcToPlainLyrics(syncedLyrics)).toBe("春泥棒");
  });
});

describe("normalizeTrackTitle", () => {
  it("removes common Spotify suffixes before lyric lookup", () => {
    expect(normalizeTrackTitle("春泥棒 - Remastered 2024")).toBe("春泥棒");
    expect(normalizeTrackTitle("Algernon (Instrumental)")).toBe("Algernon");
  });
});

describe("resolveLyrics", () => {
  it("uses the local Yorushika store when the artist matches", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(true);
    vi.mocked(yorushikaStore.findStoredSong).mockReturnValue({
      spotifyId: null,
      title: "夏の肖像",
      titleAliases: [],
      album: "幻燈",
      lyrics: "だからもっと踊るように",
    });

    const result = await resolveLyrics({
      artist: "ヨルシカ",
      track: "夏の肖像",
    });

    expect(result?.source).toBe("local");
    expect(result?.lines).toEqual([{ japanese: "だからもっと踊るように", romaji: "mock-romaji" }]);
  });

  it("falls back to LRCLIB when the artist is not Yorushika", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(false);
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: 1,
          trackName: "Some Song",
          artistName: "Other Artist",
          instrumental: false,
          plainLyrics: "hello\nworld",
          syncedLyrics: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolveLyrics({
      artist: "Other Artist",
      track: "Some Song",
    });

    expect(result?.source).toBe("lrclib");
    expect(result?.lines).toEqual([
      { japanese: "hello", romaji: "mock-romaji" },
      { japanese: "world", romaji: "mock-romaji" },
    ]);
  });

  it("returns null when nothing is found", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(false);
    const fetchMock = vi.fn(async () => new Response("not found", { status: 404 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolveLyrics({
      artist: "Other",
      track: "Nothing",
    });

    expect(result).toBeNull();
  });
});