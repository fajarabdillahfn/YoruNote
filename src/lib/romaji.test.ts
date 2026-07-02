import { describe, expect, it } from "vitest";

import { toRomajiLine, toRomajiLines } from "./romaji";

describe("toRomajiLine", () => {
  it("returns empty string for blank input", async () => {
    expect(await toRomajiLine("")).toBe("");
    expect(await toRomajiLine("   ")).toBe("");
  });

  it("converts a simple Japanese sentence to hepburn romaji", async () => {
    const romaji = await toRomajiLine("だからもっと踊るように");
    expect(romaji.toLowerCase()).toContain("dakara");
    expect(romaji.toLowerCase()).toContain("odoru");
  });
});

describe("toRomajiLines", () => {
  it("converts every line and preserves blank lines", async () => {
    const lines = ["だからもっと踊るように", ""];
    const out = await toRomajiLines(lines);
    expect(out).toHaveLength(2);
    expect(out[0].toLowerCase()).toContain("dakara");
    expect(out[1]).toBe("");
  });
});