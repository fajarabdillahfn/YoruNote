import { describe, expect, it } from "vitest";

import { attachSyncTimes, buildLyricLines, splitLyricText, type LyricLine } from "./lyric-lines";
import type { LrcLine } from "./lrc-parser";

describe("splitLyricText", () => {
  it("splits on newlines and preserves blank lines", () => {
    expect(splitLyricText("a\nb\n\nc")).toEqual(["a", "b", "", "c"]);
  });

  it("returns a single-element array for text without newlines", () => {
    expect(splitLyricText("hello")).toEqual(["hello"]);
  });

  it("returns an empty array for empty input", () => {
    expect(splitLyricText("")).toEqual([]);
  });
});

describe("buildLyricLines", () => {
  it("pairs japanese and romaji by index", () => {
    const japanese = ["だから", "もう"];
    const romaji = ["dakara", "mou"];
    const expected: LyricLine[] = [
      { japanese: "だから", romaji: "dakara" },
      { japanese: "もう", romaji: "mou" },
    ];
    expect(buildLyricLines(japanese, romaji)).toEqual(expected);
  });

  it("fills missing romaji with empty string when japanese is longer", () => {
    expect(buildLyricLines(["a", "b"], ["x"])).toEqual([
      { japanese: "a", romaji: "x" },
      { japanese: "b", romaji: "" },
    ]);
  });

  it("fills missing japanese with empty string when romaji is longer", () => {
    expect(buildLyricLines(["a"], ["x", "y"])).toEqual([
      { japanese: "a", romaji: "x" },
      { japanese: "", romaji: "y" },
    ]);
  });

  it("returns an empty array when both inputs are empty", () => {
    expect(buildLyricLines([], [])).toEqual([]);
  });
});

describe("attachSyncTimes", () => {
  it("returns lines unchanged when sync data is empty", () => {
    const lines: LyricLine[] = [{ japanese: "だから", romaji: "dakara" }];
    expect(attachSyncTimes(lines, [])).toEqual(lines);
  });

  it("attaches times for matching lines by normalized text", () => {
    const lines: LyricLine[] = [
      { japanese: "だから", romaji: "dakara" },
      { japanese: "もう", romaji: "mou" },
    ];
    const synced: LrcLine[] = [
      { timeMs: 1000, text: "だから" },
      { timeMs: 3000, text: "もう" },
    ];
    expect(attachSyncTimes(lines, synced)).toEqual([
      { japanese: "だから", romaji: "dakara", times: [1000] },
      { japanese: "もう", romaji: "mou", times: [3000] },
    ]);
  });

  it("distributes repeated chorus times across occurrences in order", () => {
    const lines: LyricLine[] = [
      { japanese: "さよならは花咲くように", romaji: "sayonara" },
      { japanese: "中間", romaji: "" },
      { japanese: "さよならは花咲くように", romaji: "sayonara" },
    ];
    const synced: LrcLine[] = [
      { timeMs: 5000, text: "さよならは花咲くように" },
      { timeMs: 9000, text: "さよならは花咲くように" },
    ];
    const result = attachSyncTimes(lines, synced);
    expect(result[0].times).toEqual([5000]);
    expect(result[2].times).toEqual([9000]);
  });

  it("leaves blank lines without times", () => {
    const lines: LyricLine[] = [
      { japanese: "だから", romaji: "dakara" },
      { japanese: "", romaji: "" },
    ];
    const synced: LrcLine[] = [{ timeMs: 1000, text: "だから" }];
    expect(attachSyncTimes(lines, synced)).toEqual([
      { japanese: "だから", romaji: "dakara", times: [1000] },
      { japanese: "", romaji: "" },
    ]);
  });
});