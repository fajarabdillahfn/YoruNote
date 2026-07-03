"use client";

import { Pause, Play, RefreshCw, SkipBack, SkipForward, Sparkles } from "lucide-react";
import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";

import { buildLyricsLookup } from "@/lib/lyrics-lookup";
import type { SpotifyPlaybackState } from "@/lib/spotify";

import { DeviceSwitcher } from "./device-switcher";
import { LibraryToggle } from "./library-toggle";
import { PlaylistsPanel } from "./playlists-panel";
import { RecentlyPlayedPanel } from "./recently-played-panel";
import { QueuePanel } from "./queue-panel";
import { TopYorushikaPanel } from "./top-yorushika-panel";
import { YorushikaSearchPanel } from "./yorushika-search-panel";

type SessionResponse = {
  connected: boolean;
  profile?: {
    displayName: string | null;
    imageUrl: string | null;
  } | null;
};

type PlayerResponse = {
  connected: boolean;
  playback: SpotifyPlaybackState | null;
  message?: string;
};

type LyricLine = { japanese: string; romaji: string; times?: number[] };

type LyricsResponse =
  | {
      found: true;
      lyrics: {
        source: "local" | "lrclib";
        trackName: string;
        titleRomaji?: string;
        titleEnglish?: string;
        artistName: string;
        albumName?: string;
        instrumental: boolean;
        lines: LyricLine[];
      };
    }
  | {
      found: false;
      message: string;
    };

type QueueResponse = {
  nowPlaying: import("@/lib/spotify").SpotifyTrack | null;
  upNext: import("@/lib/spotify").SpotifyTrack[];
};

function formatTime(ms: number | null | undefined): string {
  if (!ms || ms < 0) {
    return "0:00";
  }

  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);

  if (!response.ok) {
    throw new Error(await response.text());
  }

  return (await response.json()) as T;
}

function findActiveLineIndex(lines: LyricLine[], progressMs: number): number {
  let activeIndex = -1;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.times || line.times.length === 0) {
      continue;
    }
    const last = line.times[line.times.length - 1];
    if (progressMs >= last) {
      activeIndex = i;
    } else {
      break;
    }
  }
  return activeIndex;
}

export function YoruNoteApp() {
  const [session, setSession] = useState<SessionResponse | null>(null);
  const [playback, setPlayback] = useState<SpotifyPlaybackState | null>(null);
  const [lyrics, setLyrics] = useState<LyricsResponse | null>(null);
  const [isLoadingSession, setIsLoadingSession] = useState(true);
  const [isLoadingPlayer, setIsLoadingPlayer] = useState(false);
  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueueResponse | null>(null);
  const [isLoadingQueue, setIsLoadingQueue] = useState(false);
  const [pendingQueueUri, setPendingQueueUri] = useState<string | null>(null);

  const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Array<HTMLDivElement | null>>([]);
  const autoScrollEnabled = useRef(true);
  const lastScrolledKeyRef = useRef<string | null>(null);
  const lastScrolledIndexRef = useRef<number>(-1);

  const track = playback?.item ?? null;
  const coverUrl = track?.album.images[0]?.url;
  const mainArtist = track?.artists[0]?.name ?? "";
  const trackId = track?.id ?? "";
  const trackName = track?.name ?? "";
  const albumName = track?.album.name ?? "";
  const duration = track?.duration_ms ?? 0;
  const trackKey = track ? `${trackId}:${trackName}` : "";
  const lyricsLookup = useMemo(
    () =>
      buildLyricsLookup(
        trackId && trackName
          ? {
              id: trackId,
              name: trackName,
              duration_ms: duration,
              album: { name: albumName },
            }
          : null,
        mainArtist,
      ),
    [albumName, duration, mainArtist, trackId, trackName],
  );
  const progressPercent = duration > 0 ? Math.min(100, Math.round((playback?.progress_ms ?? 0) / duration * 100)) : 0;

  const artistNames = useMemo(() => track?.artists.map((artist) => artist.name).join(", ") ?? "", [track]);

  // Local progress ticker: keeps progress smooth between 8s Spotify polls.
  const [progress, setProgress] = useState<number>(0);

  useEffect(() => {
    const actual = playback?.progress_ms ?? 0;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing external playback state
    setProgress(actual);

    if (!playback?.is_playing) {
      return;
    }
    const cap = duration > 0 ? duration : Number.POSITIVE_INFINITY;
    const startedAt = Date.now();
    const interval = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const next = actual + elapsed;
      setProgress(next >= cap ? cap : next);
    }, 250);
    return () => window.clearInterval(interval);
  }, [playback?.progress_ms, playback?.is_playing, duration]);

  const activeLineIndex = useMemo(() => {
    if (!lyrics?.found) return -1;
    return findActiveLineIndex(lyrics.lyrics.lines, progress);
  }, [lyrics, progress]);

  const lyricsKey = lyrics?.found ? `${lyrics.lyrics.source}:${lyrics.lyrics.trackName}` : null;

  // Auto-scroll the lyrics panel so the active line stays centered.
// - On lyrics identity change: always center the active line (initial load).
// - On active line change within same lyrics: re-center only when the line
//   moves forward (skip backward seeks to avoid fighting the user).
// - When the user has manually scrolled: respect their position.
  useLayoutEffect(() => {
    if (!lyricsKey) return;
    if (activeLineIndex < 0) return;

    const lyricsChanged = lastScrolledKeyRef.current !== lyricsKey;
    const previousIndex = lastScrolledIndexRef.current;
    const lineJumpedForward = previousIndex !== activeLineIndex && activeLineIndex > previousIndex;

    if (!lyricsChanged && !lineJumpedForward) {
      return;
    }
    if (!lyricsChanged && !autoScrollEnabled.current) {
      return;
    }

    const scrollToActive = () => {
      const el = lineRefs.current[activeLineIndex];
      const container = lyricsScrollRef.current;
      if (!el || !container) return;
      const targetTop = el.offsetTop - container.clientHeight / 2 + el.offsetHeight / 2;
      container.scrollTo({ top: Math.max(0, targetTop), behavior: "auto" });
      lastScrolledIndexRef.current = activeLineIndex;
      lastScrolledKeyRef.current = lyricsKey;
    };

    if (lyricsChanged) {
      // First render after lyrics change: refs and fonts may not be
      // settled. Try sync, then two animation frames apart, then a
      // short timeout — this defeats browser scroll anchoring and any
      // microtask-driven scrollTop reset (e.g., window scroll
      // restoration racing with our hydration).
      scrollToActive();
      const raf1 = requestAnimationFrame(scrollToActive);
      const raf2 = requestAnimationFrame(() => requestAnimationFrame(scrollToActive));
      const timeout = setTimeout(scrollToActive, 80);
      return () => {
        cancelAnimationFrame(raf1);
        cancelAnimationFrame(raf2);
        clearTimeout(timeout);
      };
    }
    scrollToActive();
  }, [activeLineIndex, lyricsKey]);

  // Detect user scroll to pause auto-scroll
  useEffect(() => {
    const container = lyricsScrollRef.current;
    if (!container) return;
    let scrollTimeout: ReturnType<typeof setTimeout> | null = null;
    const handleScroll = () => {
      autoScrollEnabled.current = false;
      if (scrollTimeout) clearTimeout(scrollTimeout);
      scrollTimeout = setTimeout(() => {
        autoScrollEnabled.current = true;
      }, 4_000);
    };
    container.addEventListener("wheel", handleScroll, { passive: true });
    container.addEventListener("touchmove", handleScroll, { passive: true });
    return () => {
      container.removeEventListener("wheel", handleScroll);
      container.removeEventListener("touchmove", handleScroll);
      if (scrollTimeout) clearTimeout(scrollTimeout);
    };
  }, [trackKey]);

  const loadSession = useCallback(async () => {
    setIsLoadingSession(true);
    try {
      const data = await fetchJson<SessionResponse>("/api/spotify/session");
      setSession(data);
    } catch {
      setSession({ connected: false });
    } finally {
      setIsLoadingSession(false);
    }
  }, []);

  const loadPlayback = useCallback(async () => {
    if (!session?.connected) {
      return;
    }

    setIsLoadingPlayer(true);
    try {
      const data = await fetchJson<PlayerResponse>("/api/spotify/player");
      setPlayback(data.playback);
      setMessage(null);
    } catch {
      setPlayback(null);
      setMessage("Open Spotify, start a song, then refresh YoruNote.");
    } finally {
      setIsLoadingPlayer(false);
    }
  }, [session?.connected]);

  const loadQueue = useCallback(async () => {
    if (!session?.connected) {
      return;
    }
    setIsLoadingQueue(true);
    try {
      const data = await fetchJson<QueueResponse>("/api/spotify/queue");
      setQueue(data);
    } catch {
      // Queue endpoint returns 404 when no device; treat as empty silently
      setQueue({ nowPlaying: null, upNext: [] });
    } finally {
      setIsLoadingQueue(false);
    }
  }, [session?.connected]);

  const addToQueue = useCallback(
    async (uri: string) => {
      setPendingQueueUri(uri);
      try {
        await fetchJson("/api/spotify/queue/add", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ uri }),
        });
        await loadQueue();
      } catch {
        setMessage("Couldn't add to queue. Start Spotify on a device first.");
      } finally {
        setPendingQueueUri(null);
      }
    },
    [loadQueue],
  );

  const sendPlayerAction = useCallback(
    async (
      action: "play" | "pause" | "next" | "previous" | "seek" | "play-track" | "play-context",
      options?: { positionMs?: number; uri?: string },
    ) => {
      try {
        await fetchJson("/api/spotify/player", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            positionMs: options?.positionMs,
            uri: options?.uri,
          }),
        });
        await loadPlayback();
        autoScrollEnabled.current = true;
      } catch {
        setMessage("Spotify could not control playback. Check that a Spotify device is active.");
      }
    },
    [loadPlayback],
  );

  useEffect(() => {
    void Promise.resolve().then(loadSession);
  }, [loadSession]);

  // Disable browser scroll restoration. The browser tries to restore
  // window.scrollY on page refresh, but in a SPA the relevant scroll
  // lives inside the lyrics container. Letting the browser restore
  // window scroll on hydration can race with our lyrics scroll and
  // briefly yank the page back to the top of the document.
  useEffect(() => {
    if (typeof window !== "undefined" && window.history?.scrollRestoration) {
      window.history.scrollRestoration = "manual";
    }
  }, []);

  useEffect(() => {
    void Promise.resolve().then(loadPlayback);
    void Promise.resolve().then(loadQueue);

    if (!session?.connected) {
      return;
    }

    const interval = window.setInterval(() => {
      void loadPlayback();
      void loadQueue();
    }, 8_000);

    return () => window.clearInterval(interval);
  }, [loadPlayback, loadQueue, session?.connected]);

  useEffect(() => {
    if (!lyricsLookup) {
      return;
    }

    const currentLookup = lyricsLookup;
    const controller = new AbortController();

    async function loadLyrics() {
      setIsLoadingLyrics(true);
      try {
        const query = new URLSearchParams({
          artist: currentLookup.artist,
          track: currentLookup.track,
          album: currentLookup.album,
          durationMs: String(currentLookup.durationMs),
        });
        const data = await fetchJson<LyricsResponse>(`/api/lyrics?${query}`, {
          signal: controller.signal,
        });
        setLyrics(data);
        lineRefs.current = [];
      } catch {
        if (!controller.signal.aborted) {
          setLyrics({ found: false, message: "No lyrics found for this song yet." });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingLyrics(false);
        }
      }
    }

    void loadLyrics();

    return () => controller.abort();
  }, [lyricsLookup]);

  return (
    <main className="min-h-screen px-4 py-6 text-zinc-50 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-6xl flex-col gap-6">
        <header className="flex flex-col gap-4 rounded-[2rem] border border-white/10 bg-white/[0.04] p-6 shadow-2xl shadow-black/30 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-sky-300/20 bg-sky-300/10 px-3 py-1 text-xs font-medium text-sky-100">
              <Sparkles className="h-3.5 w-3.5" />
              Yorushika Lyrics Companion
            </div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">YoruNote</h1>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-300 sm:text-base">
              Connect Spotify, play a song, and YoruNote opens the lyrics for what you are
              listening to. Active line follows playback.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {session?.connected ? (
              <>
                <div className="rounded-full border border-white/10 bg-black/20 px-4 py-2 text-sm text-zinc-200">
                  {session.profile?.displayName ?? "Spotify connected"}
                </div>
                <form action="/api/auth/spotify/logout" method="post">
                  <button className="rounded-full border border-white/10 px-4 py-2 text-sm font-medium text-zinc-200 hover:bg-white/10">
                    Disconnect
                  </button>
                </form>
              </>
            ) : (
              <a
                className="rounded-full bg-emerald-400 px-5 py-3 text-sm font-semibold text-zinc-950 hover:bg-emerald-300"
                href="/api/auth/spotify/login"
              >
                Connect Spotify
              </a>
            )}
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <div className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
            <div className="mb-5 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Now Playing</h2>
              <div className="flex items-center gap-2">
                {session?.connected && track && (
                  <LibraryToggle
                    trackId={track.id}
                    onUnauthorized={() => setMessage("Re-authorize Spotify to save tracks.")}
                  />
                )}
                {session?.connected && (
                  <RecentlyPlayedPanel
                    currentTrackId={trackId}
                    onPlay={(uri) => void sendPlayerAction("play-track", { uri })}
                  />
                )}
                <button
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-white/10 disabled:opacity-50"
                  disabled={!session?.connected || isLoadingPlayer}
                  onClick={() => void loadPlayback()}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isLoadingPlayer ? "animate-spin" : ""}`} />
                  Refresh
                </button>
              </div>
            </div>

            {isLoadingSession ? (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm text-zinc-300">
                Checking Spotify connection...
              </div>
            ) : !session?.connected ? (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-6 text-zinc-300">
                Connect Spotify first. After login, start any song in Spotify and YoruNote will
                show the active track here.
              </div>
            ) : track ? (
              <div className="space-y-5">
                <div className="flex gap-4">
                  {coverUrl ? (
                    <Image
                      alt={`${track.album.name} cover`}
                      className="h-28 w-28 rounded-3xl object-cover shadow-xl shadow-black/40"
                      height={112}
                      src={coverUrl}
                      width={112}
                    />
                  ) : (
                    <div className="h-28 w-28 rounded-3xl bg-white/10" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xl font-semibold">{track.name}</p>
                    {lyrics?.found && (lyrics.lyrics.titleRomaji || lyrics.lyrics.titleEnglish) && (
                      <div className="mt-0.5 truncate text-xs text-zinc-500">
                        {lyrics.lyrics.titleRomaji && <span>{lyrics.lyrics.titleRomaji}</span>}
                        {lyrics.lyrics.titleRomaji && lyrics.lyrics.titleEnglish && <span> · </span>}
                        {lyrics.lyrics.titleEnglish && <span>{lyrics.lyrics.titleEnglish}</span>}
                      </div>
                    )}
                    <p className="mt-1 truncate text-sm text-zinc-300">{artistNames}</p>
                    <p className="mt-1 truncate text-xs text-zinc-500">{track.album.name}</p>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex justify-between text-xs text-zinc-400">
                    <span>{formatTime(progress)}</span>
                    <span>{formatTime(duration)}</span>
                  </div>
                  <input
                    aria-label="Seek playback"
                    className="w-full accent-emerald-300"
                    max={duration}
                    min={0}
                    onChange={(event) => {
                      autoScrollEnabled.current = true;
                      void sendPlayerAction("seek", { positionMs: Number(event.target.value) });
                    }}
                    type="range"
                    value={Math.min(progress, duration)}
                  />
                  <div className="mt-1 h-1.5 rounded-full bg-white/10">
                    <div className="h-1.5 rounded-full bg-emerald-300" style={{ width: `${progressPercent}%` }} />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <DeviceSwitcher onChange={() => void loadPlayback()} />
                  <div className="flex items-center justify-center gap-3">
                    <button
                      className="rounded-full border border-white/10 p-3 hover:bg-white/10"
                      onClick={() => void sendPlayerAction("previous")}
                    >
                      <SkipBack className="h-5 w-5" />
                    </button>
                    <button
                      className="rounded-full bg-white p-4 text-zinc-950 hover:bg-zinc-200"
                      onClick={() => void sendPlayerAction(playback?.is_playing ? "pause" : "play")}
                    >
                      {playback?.is_playing ? <Pause className="h-6 w-6" /> : <Play className="h-6 w-6" />}
                    </button>
                    <button
                      className="rounded-full border border-white/10 p-3 hover:bg-white/10"
                      onClick={() => void sendPlayerAction("next")}
                    >
                      <SkipForward className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="w-[88px]" aria-hidden />
                </div>
              </div>
            ) : (
              <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-6 text-sm leading-6 text-zinc-300">
                {message ?? "No active Spotify playback found. Start a song in Spotify, then refresh."}
              </div>
            )}
          </div>

          <div className="rounded-[2rem] border border-white/10 bg-zinc-950/70 p-5 shadow-2xl shadow-black/20">
            <div className="mb-5">
              <p className="text-xs font-semibold uppercase tracking-[0.24em] text-sky-200/70">Lyrics</p>
              <h2 className="mt-2 text-2xl font-semibold">Open lyrics for the current song</h2>
            </div>

            <div
              ref={lyricsScrollRef}
              style={{ scrollBehavior: "auto", overflowAnchor: "none" }}
              className="max-h-[28rem] overflow-y-auto rounded-3xl border border-white/10 bg-black/30 p-5"
            >
              {!track ? (
                <p className="text-sm leading-6 text-zinc-400">
                  Once Spotify reports the active track, lyrics will appear here automatically.
                </p>
              ) : isLoadingLyrics ? (
                <p className="text-sm text-zinc-400">Looking up lyrics...</p>
              ) : lyrics?.found ? (
                lyrics.lyrics.instrumental ? (
                  <p className="text-sm text-zinc-400">This track is marked as instrumental.</p>
                ) : lyrics.lyrics.lines.length > 0 ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-zinc-500">
                      <span>{lyrics.lyrics.trackName}</span>
                      <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px]">
                        {lyrics.lyrics.source === "local" ? "YoruNote store" : "LRCLIB"}
                      </span>
                    </div>
                    <div className="relative pt-2">
                      <div className="h-32" aria-hidden />
                      {lyrics.lyrics.lines.map((line, index) => {
                        const isActive = index === activeLineIndex;
                        const isBlank = !line.japanese && !line.romaji;
                        if (isBlank) {
                          return <div key={index} className="h-3" ref={(el) => { lineRefs.current[index] = el; }} />;
                        }
                        return (
                          <div
                            key={index}
                            ref={(el) => { lineRefs.current[index] = el; }}
                            className={`space-y-1 rounded-2xl px-3 py-2 transition-colors duration-200 ${
                              isActive
                                ? "bg-white/[0.08] text-zinc-50 ring-1 ring-emerald-300/30"
                                : "text-zinc-500"
                            }`}
                          >
                            <p className="text-base leading-7 font-medium">
                              {line.japanese}
                            </p>
                            {line.romaji && (
                              <p className={`text-xs leading-5 ${isActive ? "text-zinc-300" : "text-zinc-600"}`}>
                                {line.romaji}
                              </p>
                            )}
                          </div>
                        );
                      })}
                      <div className="h-32" aria-hidden />
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-zinc-400">Lyrics exist, but no text is available for this track.</p>
                )
              ) : (
                <p className="text-sm leading-6 text-zinc-400">
                  {lyrics?.message ?? "No lyrics found for this song yet."}
                </p>
              )}
            </div>
          </div>
        </section>

        {session?.connected && (
          <>
            <TopYorushikaPanel
              currentTrackId={trackId}
              onPlay={(uri) => void sendPlayerAction("play-track", { uri })}
            />
            <div className="grid gap-6 sm:grid-cols-1 lg:grid-cols-2">
              <QueuePanel
                queue={queue}
                loading={isLoadingQueue}
                pendingUri={pendingQueueUri}
                onAddTrack={(uri) => void addToQueue(uri)}
              />
              <YorushikaSearchPanel onAdd={(uri) => void addToQueue(uri)} />
            </div>
            <PlaylistsPanel
              onPlayContext={(uri) => void sendPlayerAction("play-context", { uri })}
              onAddToQueue={(uri) => void addToQueue(uri)}
            />
          </>
        )}
      </div>
    </main>
  );
}