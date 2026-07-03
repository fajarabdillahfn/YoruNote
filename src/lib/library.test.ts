import { describe, expect, it } from "vitest";

import { isTrackId, parseIds } from "./library";

describe("parseIds", () => {
  it("returns empty array for null/empty input", () => {
    expect(parseIds(null)).toEqual([]);
    expect(parseIds("")).toEqual([]);
    expect(parseIds(undefined)).toEqual([]);
  });

  it("splits comma-separated values", () => {
    expect(parseIds("a,b,c")).toEqual(["a", "b", "c"]);
  });

  it("trims whitespace", () => {
    expect(parseIds("  a , b  ,c  ")).toEqual(["a", "b", "c"]);
  });

  it("deduplicates values", () => {
    expect(parseIds("a,b,a,c,b")).toEqual(["a", "b", "c"]);
  });

  it("caps at 50", () => {
    const input = Array.from({ length: 75 }, (_, i) => `id${i}`).join(",");
    expect(parseIds(input)).toHaveLength(50);
  });

  it("skips blank entries", () => {
    expect(parseIds("a,,b,,,c,")).toEqual(["a", "b", "c"]);
  });
});

describe("isTrackId", () => {
  it("accepts non-empty short strings", () => {
    expect(isTrackId("abc123")).toBe(true);
  });

  it("rejects empty strings", () => {
    expect(isTrackId("")).toBe(false);
  });

  it("rejects non-strings", () => {
    expect(isTrackId(123)).toBe(false);
    expect(isTrackId(null)).toBe(false);
    expect(isTrackId(undefined)).toBe(false);
  });

  it("rejects strings over 63 chars (Spotify IDs are 22 chars)", () => {
    expect(isTrackId("a".repeat(64))).toBe(false);
  });
});