export type LyricLine = {
  japanese: string;
  romaji: string;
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