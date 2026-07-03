"use client";

import { ChevronDown, ChevronUp, ListMusic, Play, Plus } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import type { SpotifyPlaylist, SpotifyTrack } from "@/lib/spotify";

type PlaylistsResponse =
  | { found: true; playlists: SpotifyPlaylist[] }
  | { found: false; scopeRequired?: boolean; message: string };

type TracksResponse =
  | { found: true; tracks: SpotifyTrack[]; truncated: boolean }
  | { found: false; message: string };

type Props = {
  onPlayContext: (uri: string) => void;
  onAddToQueue: (uri: string) => void;
};

export function PlaylistsPanel({ onPlayContext, onAddToQueue }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<PlaylistsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [tracks, setTracks] = useState<SpotifyTrack[] | null>(null);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [pendingUri, setPendingUri] = useState<string | null>(null);

  useEffect(() => {
    if (!open || data) return;
    void load();
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/spotify/playlists");
        const body = (await res.json()) as PlaylistsResponse;
        setData(body);
      } catch {
        setData({ found: false, message: "Couldn't load playlists." });
      } finally {
        setLoading(false);
      }
    }
  }, [open, data]);

  useEffect(() => {
    if (!expandedId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clearing on collapse
      setTracks(null);
      return;
    }
    setTracksLoading(true);
    let cancelled = false;
    void (async () => {
      try {
        const res = await fetch(`/api/spotify/playlists/${expandedId}/tracks`);
        const body = (await res.json()) as TracksResponse;
        if (!cancelled && body.found) setTracks(body.tracks);
      } catch {
        if (!cancelled) setTracks([]);
      } finally {
        if (!cancelled) setTracksLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [expandedId]);

  const playlists = data && data.found ? data.playlists : [];
  const scopeRequired = data && !data.found && data.scopeRequired;

  return (
    <section className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
      <button
        type="button"
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 text-left"
        onClick={() => setOpen((prev) => !prev)}
      >
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
          <ListMusic className="h-4 w-4 text-sky-200" />
          Browse your playlists
        </h2>
        {open ? <ChevronUp className="h-4 w-4 text-zinc-400" /> : <ChevronDown className="h-4 w-4 text-zinc-400" />}
      </button>

      {open && (
        <div className="mt-4 space-y-3">
          {loading && !data ? (
            <p className="text-sm text-zinc-500">Loading playlists...</p>
          ) : scopeRequired ? (
            <p className="text-sm text-zinc-500">
              Spotify needs an extra permission to show your playlists. Disconnect and reconnect.
            </p>
          ) : data && !data.found ? (
            <p className="text-sm text-zinc-500">
              {"message" in data ? data.message : "Couldn't load playlists."}
            </p>
          ) : playlists.length === 0 ? (
            <p className="text-sm text-zinc-500">No playlists yet. Create one in Spotify.</p>
          ) : (
            <ul className="space-y-1">
              {playlists.map((playlist) => {
                const isExpanded = expandedId === playlist.id;
                const cover = playlist.images[0]?.url;
                return (
                  <li key={playlist.id} className="rounded-xl border border-white/5 bg-white/[0.02]">
                    <div className="flex items-center gap-3 p-2">
                      {cover ? (
                        <Image
                          alt=""
                          className="h-10 w-10 rounded object-cover"
                          height={40}
                          src={cover}
                          width={40}
                          unoptimized
                        />
                      ) : (
                        <div className="h-10 w-10 rounded bg-white/10" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{playlist.name}</p>
                        <p className="truncate text-xs text-zinc-500">
                          {playlist.owner.display_name ?? "You"} · {playlist.tracks.total} tracks
                        </p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Play ${playlist.name}`}
                        onClick={() => onPlayContext(playlist.uri)}
                        className="rounded-full bg-white p-2 text-zinc-950 hover:bg-zinc-200"
                      >
                        <Play className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Show tracks for ${playlist.name}`}
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedId(isExpanded ? null : playlist.id)}
                        className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10"
                      >
                        {isExpanded ? "Hide" : "Tracks"}
                      </button>
                    </div>
                    {isExpanded && (
                      <div className="border-t border-white/5 p-2">
                        {tracksLoading ? (
                          <p className="px-2 py-2 text-xs text-zinc-500">Loading tracks...</p>
                        ) : !tracks || tracks.length === 0 ? (
                          <p className="px-2 py-2 text-xs text-zinc-500">No playable tracks.</p>
                        ) : (
                          <ol className="space-y-1">
                            {tracks.slice(0, 20).map((track, index) => (
                              <li
                                key={`${playlist.id}-${track.id}-${index}`}
                                className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-zinc-200 hover:bg-white/5"
                              >
                                <span className="w-5 text-right text-xs text-zinc-500">{index + 1}</span>
                                <span className="min-w-0 flex-1 truncate">{track.name}</span>
                                <button
                                  type="button"
                                  aria-label={`Add ${track.name} to queue`}
                                  disabled={pendingUri === track.uri}
                                  onClick={() => {
                                    setPendingUri(track.uri);
                                    onAddToQueue(track.uri);
                                    setTimeout(() => setPendingUri(null), 1500);
                                  }}
                                  className="rounded-full border border-white/10 p-1 text-zinc-300 hover:bg-white/10 disabled:opacity-50"
                                >
                                  <Plus className="h-3 w-3" />
                                </button>
                              </li>
                            ))}
                            {tracks.length > 20 && (
                              <li className="px-2 pt-1 text-xs text-zinc-500">+ {tracks.length - 20} more</li>
                            )}
                          </ol>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}