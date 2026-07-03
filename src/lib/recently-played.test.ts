import { describe, expect, it } from "vitest";

import { formatPlayedAt } from "./recently-played";

const NOW = new Date("2026-07-03T12:00:00.000Z");

describe("formatPlayedAt", () => {
  it("returns 'Just now' for the current instant", () => {
    expect(formatPlayedAt(NOW.toISOString(), NOW)).toBe("Just now");
  });

  it("returns 'Just now' for under a minute", () => {
    const t = new Date(NOW.getTime() - 30_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("Just now");
  });

  it("returns 'Xm ago' for minutes", () => {
    const t = new Date(NOW.getTime() - 5 * 60_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("5m ago");
  });

  it("returns 'Xh ago' for hours", () => {
    const t = new Date(NOW.getTime() - 3 * 60 * 60_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("3h ago");
  });

  it("returns 'Yesterday' for 1 day ago", () => {
    const t = new Date(NOW.getTime() - 26 * 60 * 60_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("Yesterday");
  });

  it("returns 'Xd ago' for 2-6 days", () => {
    const t = new Date(NOW.getTime() - 4 * 24 * 60 * 60_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("4d ago");
  });

  it("returns locale date for >= 7 days", () => {
    const t = new Date(NOW.getTime() - 14 * 24 * 60 * 60_000).toISOString();
    const result = formatPlayedAt(t, NOW);
    expect(result).toMatch(/Jun|Jun/);
    expect(result).toMatch(/19/);
  });

  it("handles future timestamps gracefully", () => {
    const t = new Date(NOW.getTime() + 60_000).toISOString();
    expect(formatPlayedAt(t, NOW)).toBe("Just now");
  });
});