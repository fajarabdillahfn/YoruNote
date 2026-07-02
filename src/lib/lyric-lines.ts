import type { LrcLine } from "./lrc-parser";

export type LyricLine = {
  japanese: string;
  romaji: string;
  times?: number[];
};

export function splitLyricText(lyrics: string): string[] {
  if (!lyrics) {
    return [];
  }
  return lyrics.split("\n");
}

export function buildLyricLines(
  japaneseLines: string[],
  romajiLines: string[],
): LyricLine[] {
  const length = Math.max(japaneseLines.length, romajiLines.length);
  return Array.from({ length }, (_, index) => ({
    japanese: japaneseLines[index] ?? "",
    romaji: romajiLines[index] ?? "",
  }));
}

function normalize(value: string): string {
  return value.replace(/\s+/g, " ").trim();
}

export function attachSyncTimes(lines: LyricLine[], synced: LrcLine[]): LyricLine[] {
  if (synced.length === 0) {
    return lines;
  }

  const buckets = new Map<string, number[]>();
  for (const entry of synced) {
    const key = normalize(entry.text);
    if (!key) continue;
    const bucket = buckets.get(key) ?? [];
    bucket.push(entry.timeMs);
    buckets.set(key, bucket);
  }

  for (const key of buckets.keys()) {
    buckets.get(key)?.sort((a, b) => a - b);
  }

  const usage = new Map<string, number>();

  return lines.map((line) => {
    const key = normalize(line.japanese);
    if (!key) return line;
    const times = buckets.get(key);
    if (!times || times.length === 0) return line;
    const index = usage.get(key) ?? 0;
    if (index >= times.length) return line;
    usage.set(key, index + 1);
    return { ...line, times: [times[index]] };
  });
}