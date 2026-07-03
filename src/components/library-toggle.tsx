"use client";

import { Heart } from "lucide-react";
import { useEffect, useState } from "react";

type CheckResponse = { saved: boolean[] } | { message: string };

type Props = {
  trackId: string;
  onUnauthorized?: () => void;
};

export function LibraryToggle({ trackId, onUnauthorized }: Props) {
  const [saved, setSaved] = useState<boolean | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reset on track change
    setSaved(null);
    async function load() {
      try {
        const res = await fetch(`/api/spotify/library/check?ids=${trackId}`);
        const body = (await res.json()) as CheckResponse;
        if (cancelled) return;
        if ("saved" in body) {
          setSaved(body.saved[0] ?? false);
        } else {
          setSaved(false);
          if (res.status === 401 || res.status === 403) {
            onUnauthorized?.();
          }
        }
      } catch {
        if (!cancelled) setSaved(false);
      }
    }
    if (trackId) {
      void load();
    }
    return () => {
      cancelled = true;
    };
  }, [trackId, onUnauthorized]);

  async function toggle() {
    if (saved === null || pending) return;
    const next = !saved;
    setSaved(next);
    setPending(true);
    try {
      const method = next ? "PUT" : "DELETE";
      const res = await fetch(`/api/spotify/library/save?ids=${trackId}`, { method });
      if (!res.ok) {
        setSaved(!next);
        if (res.status === 401 || res.status === 403) {
          onUnauthorized?.();
        }
      }
    } catch {
      setSaved(!next);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      aria-label={saved ? "Remove from Your Library" : "Save to Your Library"}
      aria-pressed={saved ?? false}
      disabled={saved === null || pending}
      onClick={toggle}
      className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 text-zinc-200 hover:bg-white/10 disabled:opacity-50"
    >
      <Heart
        className={`h-4 w-4 ${saved ? "fill-emerald-300 text-emerald-300" : "text-zinc-200"}`}
      />
    </button>
  );
}