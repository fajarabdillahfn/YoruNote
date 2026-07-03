import { attachSyncTimes, buildLyricLines, splitLyricText } from "./lyric-lines";
import { parseLrc } from "./lrc-parser";
import type { YorushikaStore } from "./yorushika-store";

export type SeedLyricLine = {
  lineIndex: number;
  japanese: string;
  romaji: string | null;
  startMs: number | null;
  endMs: number | null;
};

export type SeedSong = {
  spotifyId: string | null;
  title: string;
  titleRomaji: string | null;
  titleEnglish: string | null;
  titleAliases: string[];
  album: string;
  contentStatus: "published";
  lyricSource: {
    provider: "yorunote-json";
    providerId: string;
    licenseNote: string;
  };
  lines: SeedLyricLine[];
};

export type ProductionSeed = {
  artist: {
    name: string;
    aliases: string[];
  };
  songs: SeedSong[];
};

function normalizeOptional(value: string | undefined): string | null {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function buildTimedLines(lyrics: string, syncedLyrics?: string): SeedLyricLine[] {
  const japaneseLines = splitLyricText(lyrics);
  const lines = attachSyncTimes(
    buildLyricLines(japaneseLines, japaneseLines.map(() => "")),
    syncedLyrics ? parseLrc(syncedLyrics) : [],
  );
  const timedIndexes = lines
    .map((line, index) => ({ index, startMs: line.times?.[0] }))
    .filter((line): line is { index: number; startMs: number } => typeof line.startMs === "number");

  const endByIndex = new Map<number, number>();
  timedIndexes.forEach((line, index) => {
    const next = timedIndexes[index + 1];
    if (next) {
      endByIndex.set(line.index, next.startMs);
    }
  });

  return lines.map((line, lineIndex) => ({
    lineIndex,
    japanese: line.japanese,
    romaji: line.romaji || null,
    startMs: line.times?.[0] ?? null,
    endMs: endByIndex.get(lineIndex) ?? null,
  }));
}

export function buildProductionSeed(store: YorushikaStore): ProductionSeed {
  return {
    artist: {
      name: store.artist,
      aliases: store.artistAliases,
    },
    songs: store.songs.map((song) => ({
      spotifyId: song.spotifyId,
      title: song.title,
      titleRomaji: normalizeOptional(song.titleRomaji),
      titleEnglish: normalizeOptional(song.titleEnglish),
      titleAliases: song.titleAliases,
      album: song.album,
      contentStatus: "published",
      lyricSource: {
        provider: "yorunote-json",
        providerId: song.spotifyId ?? `${store.artist}:${song.album}:${song.title}`,
        licenseNote: "Imported from the local YoruNote seed dataset; verify rights before public launch.",
      },
      lines: buildTimedLines(song.lyrics, song.syncedLyrics),
    })),
  };
}
