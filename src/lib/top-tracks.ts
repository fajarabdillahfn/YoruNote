import { isYorushikaArtist } from "./yorushika-aliases";
import type { SpotifyTrack } from "./spotify";

export function filterYorushika(tracks: SpotifyTrack[]): SpotifyTrack[] {
  return tracks.filter((track) => {
    const primary = track.artists[0]?.name;
    return primary ? isYorushikaArtist(primary) : false;
  });
}

export type TopTracksResponse =
  | { found: true; items: SpotifyTrack[] }
  | { found: false; scopeRequired?: boolean; message: string };