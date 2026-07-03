"use client";

import { ListMusic, Plus } from "lucide-react";
import Image from "next/image";

import type { SpotifyTrack } from "@/lib/spotify";

type QueueResponse = {
  nowPlaying: SpotifyTrack | null;
  upNext: SpotifyTrack[];
};

type Props = {
  queue: QueueResponse | null;
  loading: boolean;
  onAddTrack: (uri: string) => void;
  pendingUri?: string | null;
};

export function QueuePanel({ queue, loading, onAddTrack, pendingUri }: Props) {
  const items = queue?.upNext ?? [];

  return (
    <section className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
          <ListMusic className="h-4 w-4 text-sky-200" />
          Up next
        </h2>
        <span className="text-xs uppercase tracking-[0.18em] text-zinc-500">
          {loading ? "loading..." : `${items.length} tracks`}
        </span>
      </div>

      {!queue ? (
        <p className="text-sm text-zinc-500">Queue will appear here.</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-zinc-500">
          Nothing queued. Add tracks from search, recently played, or your top tracks.
        </p>
      ) : (
        <ul className="space-y-1">
          {items.slice(0, 8).map((track, index) => (
            <li
              key={`${track.id}-${index}`}
              className="flex items-center gap-3 rounded-xl px-2 py-2 text-zinc-200 hover:bg-white/5"
            >
              <span className="w-5 text-right text-xs text-zinc-500">{index + 1}</span>
              {track.album.images[2]?.url ? (
                <Image
                  alt=""
                  className="h-8 w-8 rounded object-cover"
                  height={32}
                  src={track.album.images[2].url}
                  width={32}
                  unoptimized
                />
              ) : (
                <div className="h-8 w-8 rounded bg-white/10" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{track.name}</p>
                <p className="truncate text-xs text-zinc-500">
                  {track.artists.map((a) => a.name).join(", ")}
                </p>
              </div>
              <button
                type="button"
                aria-label={`Re-queue ${track.name}`}
                disabled={pendingUri === track.uri}
                onClick={() => onAddTrack(track.uri)}
                className="rounded-full border border-white/10 p-1.5 text-zinc-300 hover:bg-white/10 disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {items.length > 8 && (
            <li className="px-2 pt-1 text-xs text-zinc-500">+ {items.length - 8} more</li>
          )}
        </ul>
      )}
    </section>
  );
}