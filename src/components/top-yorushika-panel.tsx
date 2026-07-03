"use client";

import { Trophy } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import type { SpotifyTrack } from "@/lib/spotify";

type Response =
  | { found: true; items: SpotifyTrack[] }
  | { found: false; scopeRequired?: boolean; message: string };

type Props = {
  onPlay: (uri: string) => void;
  currentTrackId: string;
};

const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const CACHE_KEY_PREFIX = "yorunote:top-yorushika:";

function readCache(userKey: string): { at: number; items: SpotifyTrack[] } | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY_PREFIX + userKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at: number; items: SpotifyTrack[] };
    if (Date.now() - parsed.at > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCache(userKey: string, items: SpotifyTrack[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      CACHE_KEY_PREFIX + userKey,
      JSON.stringify({ at: Date.now(), items }),
    );
  } catch {
    // ignore quota errors
  }
}

export function TopYorushikaPanel({ onPlay, currentTrackId }: Props) {
  const [items, setItems] = useState<SpotifyTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [scopeRequired, setScopeRequired] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [userKey] = useState(() => `user-${Math.random().toString(36).slice(2, 10)}`);

  useEffect(() => {
    let cancelled = false;
    const cached = readCache(userKey);
    if (cached) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from local cache
      setItems(cached.items);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrating from local cache
      setLoading(false);
    }
    async function load() {
      try {
        const res = await fetch("/api/spotify/top-tracks");
        const body = (await res.json()) as Response;
        if (cancelled) return;
        if (body.found) {
          setItems(body.items);
          setScopeRequired(false);
          writeCache(userKey, body.items);
        } else {
          if (body.scopeRequired) {
            setScopeRequired(true);
          } else {
            setMessage(body.message);
          }
        }
      } catch {
        if (!cancelled) setMessage("Couldn't load top tracks.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [userKey]);

  return (
    <section className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="inline-flex items-center gap-2 text-lg font-semibold">
          <Trophy className="h-4 w-4 text-amber-300" />
          Your top Yorushika
        </h2>
        <span className="text-xs uppercase tracking-[0.18em] text-zinc-500">
          {loading ? "loading..." : `${items.length} tracks`}
        </span>
      </div>

      {scopeRequired ? (
        <p className="text-sm text-zinc-500">
          Top tracks need an extra Spotify permission. Disconnect and reconnect to grant it.
        </p>
      ) : message ? (
        <p className="text-sm text-zinc-500">{message}</p>
      ) : !loading && items.length === 0 ? (
        <p className="text-sm text-zinc-500">
          Play more Yorushika to populate this. Spotify&apos;s top tracks only counts the last year.
        </p>
      ) : (
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {items.slice(0, 6).map((track, index) => {
            const isCurrent = track.id === currentTrackId;
            return (
              <li key={track.id}>
                <button
                  type="button"
                  onClick={() => onPlay(track.uri)}
                  disabled={isCurrent}
                  className={`group flex w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors ${
                    isCurrent
                      ? "border-emerald-300/40 bg-emerald-400/10 text-emerald-100"
                      : "border-white/10 bg-white/[0.02] text-zinc-200 hover:border-white/20 hover:bg-white/[0.05]"
                  }`}
                >
                  <span className="shrink-0 text-2xl font-semibold text-zinc-500">
                    {index + 1}
                  </span>
                  {track.album.images[1]?.url ? (
                    <Image
                      alt=""
                      className="h-12 w-12 rounded object-cover"
                      height={48}
                      src={track.album.images[1].url}
                      width={48}
                      unoptimized
                    />
                  ) : (
                    <div className="h-12 w-12 rounded bg-white/10" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{track.name}</p>
                    <p className="truncate text-xs text-zinc-500">
                      {track.artists.map((a) => a.name).join(", ")}
                    </p>
                  </div>
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}