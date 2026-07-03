import { describe, expect, it } from "vitest";

import { isYorushikaArtist, YORUSHIKA_ALIASES } from "./yorushika-aliases";

describe("isYorushikaArtist", () => {
  it("matches the Japanese name", () => {
    expect(isYorushikaArtist("ヨルシカ")).toBe(true);
  });

  it("matches romanizations case-insensitively", () => {
    expect(isYorushikaArtist("yorushika")).toBe(true);
    expect(isYorushikaArtist("YORUSHIKA")).toBe(true);
    expect(isYorushikaArtist("Yorushika")).toBe(true);
  });

  it("trims whitespace", () => {
    expect(isYorushikaArtist("  ヨルシカ  ")).toBe(true);
  });

  it("rejects unrelated artists", () => {
    expect(isYorushikaArtist("YOASOBI")).toBe(false);
    expect(isYorushikaArtist("Ado")).toBe(false);
  });

  it("rejects empty / null / undefined", () => {
    expect(isYorushikaArtist("")).toBe(false);
    expect(isYorushikaArtist(null)).toBe(false);
    expect(isYorushikaArtist(undefined)).toBe(false);
  });

  it("exports the alias list", () => {
    expect(YORUSHIKA_ALIASES).toContain("ヨルシカ");
    expect(YORUSHIKA_ALIASES).toContain("Yorushika");
  });
});