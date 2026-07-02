import { readFileSync } from "node:fs";
import { join } from "node:path";

import { normalizeTrackTitle } from "./lyrics";

export type StoredSong = {
  spotifyId: string | null;
  title: string;
  titleRomaji?: string;
  titleEnglish?: string;
  titleAliases: string[];
  album: string;
  lyrics: string;
  syncedLyrics?: string;
};

export type YorushikaStore = {
  artist: string;
  artistAliases: string[];
  songs: StoredSong[];
};

let cachedStore: YorushikaStore | null = null;

function loadStore(): YorushikaStore {
  if (cachedStore) {
    return cachedStore;
  }
  const path = join(process.cwd(), "src", "data", "yorushika-lyrics.json");
  const raw = readFileSync(path, "utf8");
  cachedStore = JSON.parse(raw) as YorushikaStore;
  return cachedStore;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function isYorushikaArtist(artist: string | null | undefined): boolean {
  if (!artist) {
    return false;
  }
  const target = normalize(artist);
  return loadStore().artistAliases.some((alias) => normalize(alias) === target);
}

export function findStoredSong(params: {
  track: string;
  album?: string;
}): StoredSong | undefined {
  const normalizedTrack = normalizeTrackTitle(params.track);
  if (!normalizedTrack) {
    return undefined;
  }
  const target = normalize(normalizedTrack);
  return loadStore().songs.find((song) => {
    if (normalize(song.title) === target) {
      return true;
    }
    return song.titleAliases.some((alias) => normalize(alias) === target);
  });
}