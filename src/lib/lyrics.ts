import { attachSyncTimes, buildLyricLines, splitLyricText, type LyricLine } from "./lyric-lines";
import { parseLrc } from "./lrc-parser";
import { toRomajiLines } from "./romaji";
import { findStoredSong, isYorushikaArtist } from "./yorushika-store";

export type { LyricLine } from "./lyric-lines";

export type LyricsResult = {
  source: "local" | "lrclib";
  trackName: string;
  titleRomaji?: string;
  titleEnglish?: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  lines: LyricLine[];
};

type LrclibTrack = {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
};

const LRC_TIMESTAMP_PATTERN = /(?:\[\d{2}:\d{2}(?:\.\d{1,3})?\])+/g;
const USER_AGENT = "YoruNote/0.1 (https://github.com/fajar/yoruNote)";

export function lrcToPlainLyrics(syncedLyrics: string): string {
  return syncedLyrics
    .split("\n")
    .map((line) => line.replace(LRC_TIMESTAMP_PATTERN, "").trim())
    .filter(Boolean)
    .join("\n");
}

export function normalizeTrackTitle(title: string): string {
  return title
    .replace(/\s+-\s+(?:remaster(?:ed)?|instrumental|live|acoustic).*/i, "")
    .replace(/\s+\((?:remaster(?:ed)?|instrumental|live|acoustic)[^)]*\)/i, "")
    .trim();
}

async function fetchFromLrclib(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<LrclibTrack | null> {
  const artist = params.artist.trim();
  const track = normalizeTrackTitle(params.track);

  if (!artist || !track) {
    return null;
  }

  const exactUrl = new URL("https://lrclib.net/api/get");
  exactUrl.searchParams.set("artist_name", artist);
  exactUrl.searchParams.set("track_name", track);
  if (params.album) exactUrl.searchParams.set("album_name", params.album);
  if (params.durationSeconds) {
    exactUrl.searchParams.set("duration", String(Math.round(params.durationSeconds)));
  }

  const exactResponse = await fetch(exactUrl, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 60 * 60 * 24 },
  });

  if (exactResponse.ok) {
    return (await exactResponse.json()) as LrclibTrack;
  }

  const searchUrl = new URL("https://lrclib.net/api/search");
  searchUrl.searchParams.set("artist_name", artist);
  searchUrl.searchParams.set("track_name", track);

  const searchResponse = await fetch(searchUrl, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 60 * 60 * 24 },
  });

  if (!searchResponse.ok) {
    return null;
  }

  const matches = (await searchResponse.json()) as LrclibTrack[];
  return matches.find((match) => match.plainLyrics || match.syncedLyrics) ?? null;
}

export async function findLyrics(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<{
  source: "lrclib";
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  lyrics: string | null;
  syncedLyrics: string | null;
} | null> {
  const track = await fetchFromLrclib(params);
  if (!track) {
    return null;
  }
  return {
    source: "lrclib",
    trackName: track.trackName,
    artistName: track.artistName,
    albumName: track.albumName,
    instrumental: track.instrumental,
    lyrics: track.plainLyrics ?? (track.syncedLyrics ? lrcToPlainLyrics(track.syncedLyrics) : null),
    syncedLyrics: track.syncedLyrics,
  };
}

export async function resolveLyrics(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<LyricsResult | null> {
  const artist = params.artist.trim();

  if (!artist) {
    return null;
  }

  if (isYorushikaArtist(artist)) {
    const stored = findStoredSong({ track: params.track, album: params.album });
    if (stored) {
      const japaneseLines = splitLyricText(stored.lyrics);
      const romajiLines = await toRomajiLines(japaneseLines);
      const lines = buildLyricLines(japaneseLines, romajiLines);
      const synced = stored.syncedLyrics ? parseLrc(stored.syncedLyrics) : [];
      return {
        source: "local",
        trackName: stored.title,
        titleRomaji: stored.titleRomaji,
        titleEnglish: stored.titleEnglish,
        artistName: artist,
        albumName: stored.album,
        instrumental: false,
        lines: attachSyncTimes(lines, synced),
      };
    }
  }

  const lrclib = await findLyrics(params);
  if (!lrclib) {
    return null;
  }

  if (lrclib.instrumental) {
    return {
      source: "lrclib",
      trackName: lrclib.trackName,
      artistName: lrclib.artistName,
      albumName: lrclib.albumName,
      instrumental: true,
      lines: [],
    };
  }

  const japaneseLines = splitLyricText(lrclib.lyrics ?? "");
  const romajiLines = await toRomajiLines(japaneseLines);
  const lines = buildLyricLines(japaneseLines, romajiLines);
  const synced = lrclib.syncedLyrics ? parseLrc(lrclib.syncedLyrics) : [];
  return {
    source: "lrclib",
    trackName: lrclib.trackName,
    artistName: lrclib.artistName,
    albumName: lrclib.albumName,
    instrumental: false,
    lines: attachSyncTimes(lines, synced),
  };
}