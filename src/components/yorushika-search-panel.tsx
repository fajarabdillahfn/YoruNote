"use client";

import { Search, Sparkles } from "lucide-react";
import Image from "next/image";
import { useEffect, useMemo, useRef, useState } from "react";

import type { SpotifyTrack } from "@/lib/spotify";
import { matchesLyricsStore } from "@/lib/yorushika-search";

type SearchResponse =
  | { found: true; items: SpotifyTrack[] }
  | { found: false; message: string };

type Props = {
  onAdd: (uri: string) => void;
};

export function YorushikaSearchPanel({ onAdd }: Props) {
  const [query, setQuery] = useState("");
  const [data, setData] = useState<SearchResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [pendingUri, setPendingUri] = useState<string | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (controllerRef.current) controllerRef.current.abort();

    const controller = new AbortController();
    controllerRef.current = controller;

    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      try {
        const url = `/api/spotify/search?q=${encodeURIComponent(query.trim())}&limit=20`;
        const res = await fetch(url, { signal: controller.signal });
        const body = (await res.json()) as SearchResponse;
        if (!controller.signal.aborted) setData(body);
      } catch (error) {
        if ((error as { name?: string }).name !== "AbortError") {
          setData({ found: false, message: "Search failed" });
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      controller.abort();
    };
  }, [query]);

  const items = useMemo(() => {
    if (!data || !data.found) return [];
    return data.items;
  }, [data]);

  return (
    <section className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
          <Search className="h-4 w-4 text-sky-200" />
          Yorushika catalog
        </h2>
        <span className="text-xs uppercase tracking-[0.18em] text-zinc-500">
          {loading ? "searching..." : `${items.length} tracks`}
        </span>
      </div>

      <label className="mb-4 block">
        <input
          aria-label="Search Yorushika catalog"
          className="w-full rounded-full border border-white/10 bg-black/40 px-4 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-emerald-300/40 focus:outline-none"
          onChange={(event) => setQuery(event.target.value)}
          placeholder="花に亡霊, だから僕は音楽を辞めた..."
          value={query}
        />
      </label>

      {items.length === 0 ? (
        <p className="text-sm text-zinc-500">
          {query.trim()
            ? loading
              ? "Searching..."
              : "No matches — try a different keyword."
            : "Type to search across Yorushika's full Spotify catalog."}
        </p>
      ) : (
        <ul className="space-y-1">
          {items.map((track) => {
            const lyricsReady = matchesLyricsStore(track, track.album.name);
            return (
              <li
                key={track.id}
                className="flex items-center gap-3 rounded-xl px-2 py-2 text-zinc-200 hover:bg-white/5"
              >
                {track.album.images[2]?.url ? (
                  <Image
                    alt=""
                    className="h-9 w-9 rounded object-cover"
                    height={36}
                    src={track.album.images[2].url}
                    width={36}
                    unoptimized
                  />
                ) : (
                  <div className="h-9 w-9 rounded bg-white/10" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 truncate text-sm font-medium">
                    <span className="truncate">{track.name}</span>
                    {lyricsReady && (
                      <span
                        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-400/10 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-200"
                        title="Lyrics available in YoruNote store"
                      >
                        <Sparkles className="h-3 w-3" />
                        lyrics
                      </span>
                    )}
                  </p>
                  <p className="truncate text-xs text-zinc-500">
                    {track.artists.map((a) => a.name).join(", ")}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label={`Add ${track.name} to queue`}
                  disabled={pendingUri === track.uri}
                  onClick={() => {
                    setPendingUri(track.uri);
                    onAdd(track.uri);
                    setTimeout(() => setPendingUri(null), 1500);
                  }}
                  className="rounded-full border border-white/10 px-3 py-1.5 text-xs text-zinc-200 hover:bg-white/10 disabled:opacity-50"
                >
                  {pendingUri === track.uri ? "added" : "queue"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}