import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { findLyrics } from "../src/lib/lyrics";

type SpotifyArtist = { id: string; name: string };
type SpotifyAlbum = { id: string; name: string };
type SpotifyTrack = {
  id: string;
  name: string;
  album: { id: string; name: string };
  artists: SpotifyArtist[];
};

const ARTIST_ID = "4LLpKhyGfvOVeywqBJOtuJ"; // Yorushika on Spotify (verify before running)

async function spotifyGet<T>(accessToken: string, path: string): Promise<T> {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Spotify ${path} -> ${res.status}`);
  return res.json() as Promise<T>;
}

async function main() {
  const accessToken = process.env.SPOTIFY_ACCESS_TOKEN;
  if (!accessToken) {
    throw new Error(
      "Set SPOTIFY_ACCESS_TOKEN to a fresh Spotify access token before running this script.",
    );
  }

  const albumsResponse = await spotifyGet<{ items: SpotifyAlbum[] }>(
    accessToken,
    `/artists/${ARTIST_ID}/albums?include_groups=album,single&market=JP&limit=50`,
  );

  const seenTrackIds = new Set<string>();
  const songs: Array<{
    spotifyId: string;
    title: string;
    titleAliases: string[];
    album: string;
    lyrics: string;
  }> = [];

  for (const album of albumsResponse.items) {
    const albumResponse = await spotifyGet<{ items: SpotifyTrack[] }>(
      accessToken,
      `/albums/${album.id}/tracks?market=JP&limit=50`,
    );
    for (const track of albumResponse.items) {
      if (seenTrackIds.has(track.id)) continue;
      seenTrackIds.add(track.id);

      const result = await findLyrics({
        artist: "ヨルシカ",
        track: track.name,
        album: album.name,
      });

      const plain = result ? result.lyrics : null;
      if (!plain) {
        console.warn(`No lyrics for ${track.name}`);
        continue;
      }

      songs.push({
        spotifyId: track.id,
        title: track.name,
        titleAliases: [],
        album: album.name,
        lyrics: plain,
      });
    }
  }

  const payload = {
    artist: "ヨルシカ",
    artistAliases: ["Yorushika", "YORUSHIKA", "ヨルシカ"],
    songs,
  };

  const target = join(process.cwd(), "src", "data", "yorushika-lyrics.json");
  writeFileSync(target, JSON.stringify(payload, null, 2) + "\n", "utf8");
  console.log(`Wrote ${songs.length} songs to ${target}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});