import { findStoredSong, isYorushikaArtist } from "./yorushika-store";
import type { SpotifyTrack } from "./spotify";

const BASE_FILTER = "artist:ヨルシカ OR artist:Yorushika";

function escapeQuery(input: string): string {
  return input.replace(/["\\]/g, (match) => `\\${match}`);
}

export function buildSearchQuery(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) {
    return BASE_FILTER;
  }
  return `${BASE_FILTER} ${escapeQuery(trimmed)}`;
}

export function isYorushikaTrack(track: SpotifyTrack): boolean {
  const primary = track.artists[0]?.name;
  return primary ? isYorushikaArtist(primary) : false;
}

export function matchesLyricsStore(track: SpotifyTrack, albumName: string): boolean {
  return findStoredSong({ track: track.name, album: albumName }) !== undefined;
}

export type SearchResponse = {
  items: SpotifyTrack[];
};

export type SearchApiResponse =
  | { found: true; items: SpotifyTrack[] }
  | { found: false; message: string };