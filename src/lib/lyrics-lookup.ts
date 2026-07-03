export type LyricsLookup = {
  key: string;
  artist: string;
  track: string;
  album: string;
  durationMs: number;
};

export type LyricsLookupTrack = {
  id: string;
  name: string;
  duration_ms: number;
  album: {
    name: string;
  };
};

export function buildLyricsLookup(track: LyricsLookupTrack | null, mainArtist: string): LyricsLookup | null {
  const artist = mainArtist.trim();
  if (!track || !artist) {
    return null;
  }

  return {
    key: [track.id, track.name, track.album.name, track.duration_ms, artist].join(":"),
    artist,
    track: track.name,
    album: track.album.name,
    durationMs: track.duration_ms,
  };
}
