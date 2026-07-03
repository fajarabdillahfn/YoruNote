"use client";

import { History } from "lucide-react";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import { formatPlayedAt, type RecentlyPlayedItem } from "@/lib/recently-played";

type Response =
  | { found: true; items: RecentlyPlayedItem[] }
  | { found: false; premiumRequired?: boolean; message?: string };

type Props = {
  currentTrackId: string;
  onPlay: (uri: string) => void;
};

export function RecentlyPlayedPanel({ currentTrackId, onPlay }: Props) {
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<Response | null>(null);
  const [loading, setLoading] = useState(false);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);

  async function load() {
    setLoading(true);
    try {
      const res = await fetch("/api/spotify/recently-played");
      const body = (await res.json()) as Response;
      setData(body);
    } catch {
      setData({ found: false, message: "Couldn't load history" });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!open) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initial fetch on dropdown open
    void load();
    const interval = window.setInterval(() => void load(), 30_000);
    return () => window.clearInterval(interval);
  }, [open, currentTrackId]);

  useEffect(() => {
    if (!open) return;
    function onClick(event: MouseEvent) {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        buttonRef.current?.contains(target)
      ) {
        return;
      }
      setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const items = data && "items" in data ? data.items : [];
  const gated = data && "premiumRequired" in data && data.premiumRequired;

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label="Recently played"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-zinc-200 hover:bg-white/10"
        onClick={() => setOpen((prev) => !prev)}
      >
        <History className="h-4 w-4" />
      </button>

      {open && (
        <div
          ref={popoverRef}
          className="absolute right-0 z-30 mt-2 w-80 rounded-2xl border border-white/10 bg-zinc-950/95 p-3 shadow-2xl shadow-black/40 backdrop-blur"
        >
          <p className="px-2 pb-2 text-xs font-semibold uppercase tracking-[0.18em] text-zinc-400">
            Recently played
          </p>
          {loading && !data ? (
            <p className="px-2 py-4 text-sm text-zinc-500">Loading...</p>
          ) : gated ? (
            <p className="px-2 py-4 text-sm text-zinc-500">
              Spotify history needs Premium. Sign up to see your last 50 tracks here.
            </p>
          ) : data && !data.found ? (
            <p className="px-2 py-4 text-sm text-zinc-500">
              {("message" in data && data.message) || "Couldn't load history."}
            </p>
          ) : items.length === 0 ? (
            <p className="px-2 py-4 text-sm text-zinc-500">No recent plays yet.</p>
          ) : (
            <ul className="max-h-96 space-y-1 overflow-y-auto">
              {items.map((item) => {
                const isCurrent = item.track.id === currentTrackId;
                return (
                  <li key={`${item.track.id}-${item.playedAt}`}>
                    <button
                      type="button"
                      disabled={isCurrent}
                      onClick={() => onPlay(item.track.uri)}
                      className={`flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors ${
                        isCurrent
                          ? "bg-emerald-400/10 text-emerald-100"
                          : "text-zinc-200 hover:bg-white/5"
                      }`}
                    >
                      {item.track.album.images[2]?.url ? (
                        <Image
                          alt=""
                          className="h-8 w-8 rounded object-cover"
                          height={32}
                          src={item.track.album.images[2].url}
                          width={32}
                          unoptimized
                        />
                      ) : (
                        <div className="h-8 w-8 rounded bg-white/10" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{item.track.name}</p>
                        <p className="truncate text-xs text-zinc-500">
                          {item.track.artists.map((a) => a.name).join(", ")}
                        </p>
                      </div>
                      <span className="shrink-0 text-[10px] uppercase tracking-wider text-zinc-500">
                        {formatPlayedAt(item.playedAt)}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}