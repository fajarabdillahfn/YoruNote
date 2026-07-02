import { describe, expect, it } from "vitest";

import { findStoredSong, isYorushikaArtist } from "./yorushika-store";

describe("isYorushikaArtist", () => {
  it("matches the Japanese artist name exactly", () => {
    expect(isYorushikaArtist("ヨルシカ")).toBe(true);
  });

  it("matches aliases case-insensitively", () => {
    expect(isYorushikaArtist("yorushika")).toBe(true);
    expect(isYorushikaArtist("YORUSHIKA")).toBe(true);
  });

  it("returns false for unrelated artists", () => {
    expect(isYorushikaArtist("YOASOBI")).toBe(false);
    expect(isYorushikaArtist("")).toBe(false);
  });

  it("trims whitespace before comparing", () => {
    expect(isYorushikaArtist("  ヨルシカ  ")).toBe(true);
  });
});

describe("findStoredSong", () => {
  it("finds a song by exact title", () => {
    const song = findStoredSong({ track: "夏の肖像", album: "幻燈" });
    expect(song?.title).toBe("夏の肖像");
  });

  it("returns undefined when the track is not in the store", () => {
    expect(findStoredSong({ track: "Unknown Song" })).toBeUndefined();
  });

  it("normalizes a ' - Remastered' suffix before matching", () => {
    expect(findStoredSong({ track: "夏の肖像 - Remastered" })?.title).toBe("夏の肖像");
  });
});