import { describe, expect, it } from "vitest";

import { buildLyricLines, splitLyricText, type LyricLine } from "./lyric-lines";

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