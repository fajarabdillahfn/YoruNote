import { describe, expect, it } from "vitest";

import { parseLrc } from "./lrc-parser";

describe("parseLrc", () => {
  it("parses [mm:ss.xxx] timestamps to milliseconds", () => {
    const lrc = "[00:08.554] hello\n[00:11.830] world";
    expect(parseLrc(lrc)).toEqual([
      { timeMs: 8554, text: "hello" },
      { timeMs: 11830, text: "world" },
    ]);
  });

  it("handles timestamps without milliseconds", () => {
    const lrc = "[01:23] hello";
    expect(parseLrc(lrc)).toEqual([{ timeMs: 83_000, text: "hello" }]);
  });

  it("emits one entry per timestamp for repeated lines", () => {
    const lrc = "[00:10.20][00:12.40] chorus";
    expect(parseLrc(lrc)).toEqual([
      { timeMs: 10_200, text: "chorus" },
      { timeMs: 12_400, text: "chorus" },
    ]);
  });

  it("skips metadata lines ([ar:...], [ti:...])", () => {
    const lrc = "[ar:Yorushika]\n[ti:Natsu no Shouzou]\n[00:01.000] line";
    expect(parseLrc(lrc)).toEqual([{ timeMs: 1000, text: "line" }]);
  });

  it("skips timestamp-only blank lines", () => {
    const lrc = "[00:00.000]\n[00:08.554] hello\n[00:27.505]";
    expect(parseLrc(lrc)).toEqual([{ timeMs: 8554, text: "hello" }]);
  });

  it("returns empty array for empty input", () => {
    expect(parseLrc("")).toEqual([]);
  });

  it("ignores unparseable lines", () => {
    const lrc = "just text\n[00:05.000] valid";
    expect(parseLrc(lrc)).toEqual([{ timeMs: 5000, text: "valid" }]);
  });
});