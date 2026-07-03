import { findStoredSong } from "./yorushika-store";
import { isYorushikaArtist } from "./yorushika-aliases";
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

export type SearchTrack = SpotifyTrack & { lyricsReady: boolean };

export function enrichWithLyricsReady(tracks: SpotifyTrack[]): SearchTrack[] {
  return tracks.map((track) => ({
    ...track,
    lyricsReady: matchesLyricsStore(track, track.album.name),
  }));
}

export type SearchResponse = {
  items: SearchTrack[];
};

export type SearchApiResponse =
  | { found: true; items: SearchTrack[] }
  | { found: false; message: string };