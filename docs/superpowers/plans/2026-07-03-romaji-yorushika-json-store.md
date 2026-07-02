# Romaji + Yorushika JSON Lyric Store Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display Japanese lyrics with auto-generated romaji for every line, using a committed JSON store for all Yorushika songs and LRCLIB as fallback for everything else.

**Architecture:** A new `resolveLyrics()` function in `src/lib/lyrics.ts` first checks `src/data/yorushika-lyrics.json` when the artist matches a Yorushika alias, then falls back to LRCLIB. The resolved plain text is split into lines and converted to romaji server-side via `kuroshiro` (Node runtime). The API returns `{ lines: [{ japanese, romaji }] }` and the UI renders each pair stacked.

**Tech Stack:** Next.js 15 App Router, TypeScript, Vitest, `kuroshiro` + `kuroshiro-analyzer-kuromoji` (server-only romaji conversion), `tsx` (seed script runner).

---

## Current State (already working — do NOT rebuild)

- Spotify OAuth PKCE flow (login, callback, logout) — `src/app/api/auth/spotify/`
- Spotify playback metadata + controls — `src/app/api/spotify/player/`
- LRCLIB plain-lyrics fetch — `src/lib/lyrics.ts` (`findLyrics`)
- Lyrics API route — `src/app/api/lyrics/route.ts` (currently runtime defaults to Node)
- UI renders a single `<pre>` block — `src/components/yorunote-app.tsx`
- Tests exist for `lyrics.ts` and `spotify.ts`

## Out of Scope

Synced/highlighted lyrics, translations, references, PostgreSQL, furigana, scraping romaji. V2+ work.

---

## File Structure

**Create:**
- `src/lib/lyric-lines.ts` — pure `splitLyricText` + `buildLyricLines` helpers
- `src/lib/lyric-lines.test.ts` — unit tests
- `src/lib/romaji.ts` — `kuroshiro` singleton + `toRomajiLine` / `toRomajiLines`
- `src/lib/yorushika-store.ts` — `isYorushikaArtist`, `findStoredSong`
- `src/lib/yorushika-store.test.ts` — unit tests
- `src/data/yorushika-lyrics.json` — seeded with one song (`夏の肖像`) so the store code can be exercised end-to-end
- `scripts/seed-yorushika-lyrics.ts` — populates the JSON for all Yorushika songs via Spotify + LRCLIB
- `docs/superpowers/plans/2026-07-03-romaji-yorushika-json-store.md` — this plan

**Modify:**
- `package.json` — add `kuroshiro`, `kuroshiro-analyzer-kuromoji`, `tsx`, `seed:lyrics` script, `type: "module"` is NOT added (Next.js handles TS files)
- `src/lib/lyrics.ts` — extend `LyricsResult`, add `resolveLyrics`
- `src/app/api/lyrics/route.ts` — call `resolveLyrics`, set `export const runtime = "nodejs"`
- `src/components/yorunote-app.tsx` — render `lines[]` instead of `<pre>`, show source badge
- `src/lib/spotify.ts` — `getAppUrl()` rejects `0.0.0.0` / `::`
- `src/app/api/auth/spotify/login/route.ts` — use `getAppUrl()`
- `src/app/api/auth/spotify/logout/route.ts` — use `getAppUrl()`

---

## Task 1: Install dependencies

**Files:**
- Modify: `package.json`

- [ ] **Step 1: Install runtime + dev dependencies**

Run from `/home/fajar/yoruNote`:

```bash
npm install kuroshiro kuroshiro-analyzer-kuromoji
npm install -D tsx
```

Expected: `package.json` `dependencies` now lists `kuroshiro` and `kuroshiro-analyzer-kuromoji`; `devDependencies` lists `tsx`. No peer-dep warnings that fail the install.

- [ ] **Step 2: Verify install**

Run:
```bash
ls node_modules/kuroshiro node_modules/kuroshiro-analyzer-kuromoji node_modules/.bin/tsx
```
Expected: all three paths printed. If any are missing, re-run the install step.

- [ ] **Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: add kuroshiro + tsx for romaji generation and seed script"
```

---

## Task 2: TDD `splitLyricText` and `buildLyricLines`

**Files:**
- Create: `src/lib/lyric-lines.ts`
- Create: `src/lib/lyric-lines.test.ts`

- [ ] **Step 1: Write the failing tests**

Create `src/lib/lyric-lines.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { buildLyricLines, splitLyricText, type LyricLine } from "./lyric-lines";

describe("splitLyricText", () => {
  it("splits on newlines and preserves blank lines", () => {
    expect(splitLyricText("a\nb\n\nc")).toEqual(["a", "b", "", "c"]);
  });

  it("returns a single-element array for text without newlines", () => {
    expect(splitLyricText("hello")).toEqual(["hello"]);
  });

  it("returns an empty array for empty input", () => {
    expect(splitLyricText("")).toEqual([]);
  });
});

describe("buildLyricLines", () => {
  it("pairs japanese and romaji by index", () => {
    const japanese = ["だから", "もう"];
    const romaji = ["dakara", "mou"];
    const expected: LyricLine[] = [
      { japanese: "だから", romaji: "dakara" },
      { japanese: "もう", romaji: "mou" },
    ];
    expect(buildLyricLines(japanese, romaji)).toEqual(expected);
  });

  it("fills missing romaji with empty string when japanese is longer", () => {
    expect(buildLyricLines(["a", "b"], ["x"])).toEqual([
      { japanese: "a", romaji: "x" },
      { japanese: "b", romaji: "" },
    ]);
  });

  it("fills missing japanese with empty string when romaji is longer", () => {
    expect(buildLyricLines(["a"], ["x", "y"])).toEqual([
      { japanese: "a", romaji: "x" },
      { japanese: "", romaji: "y" },
    ]);
  });

  it("returns an empty array when both inputs are empty", () => {
    expect(buildLyricLines([], [])).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the tests — verify RED**

Run:
```bash
npx vitest run src/lib/lyric-lines.test.ts
```
Expected: failure with `Cannot find module './lyric-lines'` or `splitLyricText is not a function`.

- [ ] **Step 3: Implement `src/lib/lyric-lines.ts`**

Create `src/lib/lyric-lines.ts`:

```ts
export type LyricLine = {
  japanese: string;
  romaji: string;
};

export function splitLyricText(lyrics: string): string[] {
  if (!lyrics) {
    return [];
  }
  return lyrics.split("\n");
}

export function buildLyricLines(
  japaneseLines: string[],
  romajiLines: string[],
): LyricLine[] {
  const length = Math.max(japaneseLines.length, romajiLines.length);
  return Array.from({ length }, (_, index) => ({
    japanese: japaneseLines[index] ?? "",
    romaji: romajiLines[index] ?? "",
  }));
}
```

- [ ] **Step 4: Run the tests — verify GREEN**

Run:
```bash
npx vitest run src/lib/lyric-lines.test.ts
```
Expected: all 7 assertions pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/lyric-lines.ts src/lib/lyric-lines.test.ts
git commit -m "feat(lyrics): add lyric line splitter and JP/romaji pair builder"
```

---

## Task 3: TDD `isYorushikaArtist`

**Files:**
- Create: `src/lib/yorushika-store.ts`
- Create: `src/lib/yorushika-store.test.ts`

- [ ] **Step 1: Create the seeded JSON store**

Create `src/data/yorushika-lyrics.json`:

```json
{
  "artist": "ヨルシカ",
  "artistAliases": ["Yorushika", "YORUSHIKA", "ヨルシカ"],
  "songs": [
    {
      "spotifyId": null,
      "title": "夏の肖像",
      "titleAliases": ["Natsu no Shouzou"],
      "album": "幻燈",
      "lyrics": "だからもっと踊るように\nほろりほろり落ちるように\n二人でいたいのに\n残酷なほど 同じ夢を見て"
    }
  ]
}
```

- [ ] **Step 2: Write the failing tests**

Create `src/lib/yorushika-store.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { findStoredSong, isYorushikaArtist } from "./yorushika-store";

describe("isYorushikaArtist", () => {
  it("matches the Japanese artist name exactly", () => {
    expect(isYorushikaArtist("ヨルシカ")).toBe(true);
  });

  it("matches aliases case-insensitively", () => {
    expect(isYorushikaArtist("yorushika")).toBe(true);
    expect(isYorushikaArtist("YORUSHIKA")).toBe(true);
  });

  it("returns false for unrelated artists", () => {
    expect(isYorushikaArtist("YOASOBI")).toBe(false);
    expect(isYorushikaArtist("")).toBe(false);
  });

  it("trims whitespace before comparing", () => {
    expect(isYorushikaArtist("  ヨルシカ  ")).toBe(true);
  });
});

describe("findStoredSong", () => {
  it("finds a song by exact title", () => {
    const song = findStoredSong({ track: "夏の肖像", album: "幻燈" });
    expect(song?.title).toBe("夏の肖像");
  });

  it("returns undefined when the track is not in the store", () => {
    expect(findStoredSong({ track: "Unknown Song" })).toBeUndefined();
  });

  it("normalizes a ' - Remastered' suffix before matching", () => {
    expect(findStoredSong({ track: "夏の肖像 - Remastered" })?.title).toBe("夏の肖像");
  });
});
```

- [ ] **Step 3: Run the tests — verify RED**

Run:
```bash
npx vitest run src/lib/yorushika-store.test.ts
```
Expected: failure — module not found.

- [ ] **Step 4: Implement `src/lib/yorushika-store.ts`**

Create `src/lib/yorushika-store.ts`:

```ts
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { normalizeTrackTitle } from "./lyrics";

export type StoredSong = {
  spotifyId: string | null;
  title: string;
  titleAliases: string[];
  album: string;
  lyrics: string;
};

export type YorushikaStore = {
  artist: string;
  artistAliases: string[];
  songs: StoredSong[];
};

let cachedStore: YorushikaStore | null = null;

function loadStore(): YorushikaStore {
  if (cachedStore) {
    return cachedStore;
  }
  const path = join(process.cwd(), "src", "data", "yorushika-lyrics.json");
  const raw = readFileSync(path, "utf8");
  cachedStore = JSON.parse(raw) as YorushikaStore;
  return cachedStore;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

export function isYorushikaArtist(artist: string | null | undefined): boolean {
  if (!artist) {
    return false;
  }
  const target = normalize(artist);
  return loadStore().artistAliases.some((alias) => normalize(alias) === target);
}

export function findStoredSong(params: {
  track: string;
  album?: string;
}): StoredSong | undefined {
  const normalizedTrack = normalizeTrackTitle(params.track);
  if (!normalizedTrack) {
    return undefined;
  }
  const target = normalize(normalizedTrack);
  return loadStore().songs.find((song) => {
    if (normalize(song.title) === target) {
      return true;
    }
    return song.titleAliases.some((alias) => normalize(alias) === target);
  });
}
```

- [ ] **Step 5: Run the tests — verify GREEN**

Run:
```bash
npx vitest run src/lib/yorushika-store.test.ts
```
Expected: all 7 assertions pass.

- [ ] **Step 6: Commit**

```bash
git add src/data/yorushika-lyrics.json src/lib/yorushika-store.ts src/lib/yorushika-store.test.ts
git commit -m "feat(yorushika): add local JSON store + artist/track matching"
```

---

## Task 4: TDD server-side romaji converter

**Files:**
- Create: `src/lib/romaji.ts`
- Create: `src/lib/romaji.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/romaji.test.ts`:

```ts
import { describe, expect, it } from "vitest";

import { toRomajiLine, toRomajiLines } from "./romaji";

describe("toRomajiLine", () => {
  it("returns empty string for blank input", async () => {
    expect(await toRomajiLine("")).toBe("");
    expect(await toRomajiLine("   ")).toBe("");
  });

  it("converts a simple Japanese sentence to hepburn romaji", async () => {
    const romaji = await toRomajiLine("だからもっと踊るように");
    expect(romaji.toLowerCase()).toContain("dakara");
    expect(romaji.toLowerCase()).toContain("odoru");
  });
});

describe("toRomajiLines", () => {
  it("converts every line and preserves blank lines", async () => {
    const lines = ["だからもっと踊るように", ""];
    const out = await toRomajiLines(lines);
    expect(out).toHaveLength(2);
    expect(out[0].toLowerCase()).toContain("dakara");
    expect(out[1]).toBe("");
  });
});
```

- [ ] **Step 2: Run the tests — verify RED**

Run:
```bash
npx vitest run src/lib/romaji.test.ts
```
Expected: failure — module not found.

- [ ] **Step 3: Implement `src/lib/romaji.ts`**

Create `src/lib/romaji.ts`:

```ts
import Kuroshiro from "kuroshiro";
import KuromojiAnalyzer from "kuroshiro-analyzer-kuromoji";

let instance: Kuroshiro | null = null;
let initializing: Promise<Kuroshiro> | null = null;

async function getKuroshiro(): Promise<Kuroshiro> {
  if (instance) {
    return instance;
  }
  if (!initializing) {
    const kuroshiro = new Kuroshiro();
    initializing = kuroshiro.init(new KuromojiAnalyzer()).then(() => {
      instance = kuroshiro;
      return kuroshiro;
    });
  }
  return initializing;
}

export async function toRomajiLine(line: string): Promise<string> {
  if (!line.trim()) {
    return "";
  }
  const ks = await getKuroshiro();
  return ks.convert(line, {
    to: "romaji",
    mode: "normal",
    romajiSystem: "hepburn",
  });
}

export async function toRomajiLines(lines: string[]): Promise<string[]> {
  return Promise.all(lines.map(toRomajiLine));
}
```

- [ ] **Step 4: Run the tests — verify GREEN**

Run:
```bash
npx vitest run src/lib/romaji.test.ts
```
Expected: all assertions pass. (First run may take a few seconds while kuromoji initializes; that is normal.)

- [ ] **Step 5: Commit**

```bash
git add src/lib/romaji.ts src/lib/romaji.test.ts
git commit -m "feat(romaji): add server-side kuroshiro converter"
```

---

## Task 5: TDD `resolveLyrics`

**Files:**
- Modify: `src/lib/lyrics.ts`
- Modify: `src/lib/lyrics.test.ts`

- [ ] **Step 1: Add the new failing tests**

Append to `src/lib/lyrics.test.ts` (keep existing tests):

```ts
import { resolveLyrics } from "./lyrics";
import * as yorushikaStore from "./yorushika-store";
import * as romaji from "./romaji";

vi.mock("./yorushika-store", () => ({
  isYorushikaArtist: vi.fn(),
  findStoredSong: vi.fn(),
}));
vi.mock("./romaji", () => ({
  toRomajiLines: vi.fn(async (lines: string[]) => lines.map(() => "mock-romaji")),
}));

describe("resolveLyrics", () => {
  it("uses the local Yorushika store when the artist matches", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(true);
    vi.mocked(yorushikaStore.findStoredSong).mockReturnValue({
      spotifyId: null,
      title: "夏の肖像",
      titleAliases: [],
      album: "幻燈",
      lyrics: "だからもっと踊るように",
    });

    const result = await resolveLyrics({
      artist: "ヨルシカ",
      track: "夏の肖像",
    });

    expect(result?.source).toBe("local");
    expect(result?.lines).toEqual([{ japanese: "だからもっと踊るように", romaji: "mock-romaji" }]);
  });

  it("falls back to LRCLIB when the artist is not Yorushika", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(false);
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          id: 1,
          trackName: "Some Song",
          artistName: "Other Artist",
          instrumental: false,
          plainLyrics: "hello\nworld",
          syncedLyrics: null,
        }),
        { status: 200, headers: { "content-type": "application/json" } },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolveLyrics({
      artist: "Other Artist",
      track: "Some Song",
    });

    expect(result?.source).toBe("lrclib");
    expect(result?.lines).toEqual([
      { japanese: "hello", romaji: "mock-romaji" },
      { japanese: "world", romaji: "mock-romaji" },
    ]);
  });

  it("returns null when nothing is found", async () => {
    vi.mocked(yorushikaStore.isYorushikaArtist).mockReturnValue(false);
    const fetchMock = vi.fn(async () => new Response("[]", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    const result = await resolveLyrics({
      artist: "Other",
      track: "Nothing",
    });

    expect(result).toBeNull();
  });
});
```

Also add `vi` to the vitest import at the top of the file:

```ts
import { describe, expect, it, vi } from "vitest";
```

- [ ] **Step 2: Run the tests — verify RED**

Run:
```bash
npx vitest run src/lib/lyrics.test.ts
```
Expected: failure — `resolveLyrics is not a function` or mock-related error.

- [ ] **Step 3: Extend `src/lib/lyrics.ts`**

Replace the entire content of `src/lib/lyrics.ts` with:

```ts
import { findStoredSong, isYorushikaArtist } from "./yorushika-store";
import { buildLyricLines, splitLyricText, type LyricLine } from "./lyric-lines";
import { toRomajiLines } from "./romaji";

export type { LyricLine } from "./lyric-lines";

export type LyricsResult = {
  source: "local" | "lrclib";
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  lines: LyricLine[];
};

type LrclibTrack = {
  id: number;
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  plainLyrics: string | null;
  syncedLyrics: string | null;
};

const LRC_TIMESTAMP_PATTERN = /(?:\[\d{2}:\d{2}(?:\.\d{1,3})?\])+/g;
const USER_AGENT = "YoruNote/0.1 (https://github.com/fajar/yoruNote)";

export function lrcToPlainLyrics(syncedLyrics: string): string {
  return syncedLyrics
    .split("\n")
    .map((line) => line.replace(LRC_TIMESTAMP_PATTERN, "").trim())
    .filter(Boolean)
    .join("\n");
}

export function normalizeTrackTitle(title: string): string {
  return title
    .replace(/\s+-\s+(?:remaster(?:ed)?|instrumental|live|acoustic).*/i, "")
    .replace(/\s+\((?:remaster(?:ed)?|instrumental|live|acoustic)[^)]*\)/i, "")
    .trim();
}

async function fetchFromLrclib(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<LrclibTrack | null> {
  const artist = params.artist.trim();
  const track = normalizeTrackTitle(params.track);

  if (!artist || !track) {
    return null;
  }

  const exactUrl = new URL("https://lrclib.net/api/get");
  exactUrl.searchParams.set("artist_name", artist);
  exactUrl.searchParams.set("track_name", track);
  if (params.album) exactUrl.searchParams.set("album_name", params.album);
  if (params.durationSeconds) {
    exactUrl.searchParams.set("duration", String(Math.round(params.durationSeconds)));
  }

  const exactResponse = await fetch(exactUrl, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 60 * 60 * 24 },
  });

  if (exactResponse.ok) {
    return (await exactResponse.json()) as LrclibTrack;
  }

  const searchUrl = new URL("https://lrclib.net/api/search");
  searchUrl.searchParams.set("artist_name", artist);
  searchUrl.searchParams.set("track_name", track);

  const searchResponse = await fetch(searchUrl, {
    headers: { "User-Agent": USER_AGENT },
    next: { revalidate: 60 * 60 * 24 },
  });

  if (!searchResponse.ok) {
    return null;
  }

  const matches = (await searchResponse.json()) as LrclibTrack[];
  return matches.find((match) => match.plainLyrics || match.syncedLyrics) ?? null;
}

export async function findLyrics(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<{
  source: "lrclib";
  trackName: string;
  artistName: string;
  albumName?: string;
  instrumental: boolean;
  lyrics: string | null;
} | null> {
  const track = await fetchFromLrclib(params);
  if (!track) {
    return null;
  }
  return {
    source: "lrclib",
    trackName: track.trackName,
    artistName: track.artistName,
    albumName: track.albumName,
    instrumental: track.instrumental,
    lyrics: track.plainLyrics ?? (track.syncedLyrics ? lrcToPlainLyrics(track.syncedLyrics) : null),
  };
}

export async function resolveLyrics(params: {
  artist: string;
  track: string;
  album?: string;
  durationSeconds?: number;
}): Promise<LyricsResult | null> {
  const artist = params.artist.trim();

  if (!artist) {
    return null;
  }

  if (isYorushikaArtist(artist)) {
    const stored = findStoredSong({ track: params.track, album: params.album });
    if (stored) {
      const japaneseLines = splitLyricText(stored.lyrics);
      const romajiLines = await toRomajiLines(japaneseLines);
      return {
        source: "local",
        trackName: stored.title,
        artistName: artist,
        albumName: stored.album,
        instrumental: false,
        lines: buildLyricLines(japaneseLines, romajiLines),
      };
    }
  }

  const lrclib = await findLyrics(params);
  if (!lrclib || lrclib.instrumental) {
    return lrclib && lrclib.instrumental
      ? {
          source: "lrclib",
          trackName: lrclib.trackName,
          artistName: lrclib.artistName,
          albumName: lrclib.albumName,
          instrumental: true,
          lines: [],
        }
      : null;
  }

  const japaneseLines = splitLyricText(lrclib.lyrics ?? "");
  const romajiLines = await toRomajiLines(japaneseLines);
  return {
    source: "lrclib",
    trackName: lrclib.trackName,
    artistName: lrclib.artistName,
    albumName: lrclib.albumName,
    instrumental: false,
    lines: buildLyricLines(japaneseLines, romajiLines),
  };
}
```

- [ ] **Step 4: Run the tests — verify GREEN**

Run:
```bash
npx vitest run src/lib/lyrics.test.ts
```
Expected: all assertions pass.

- [ ] **Step 5: Commit**

```bash
git add src/lib/lyrics.ts src/lib/lyrics.test.ts
git commit -m "feat(lyrics): add resolveLyrics with local + LRCLIB fallback"
```

---

## Task 6: Wire `resolveLyrics` into the API route

**Files:**
- Modify: `src/app/api/lyrics/route.ts`

- [ ] **Step 1: Replace the route handler**

Replace the entire content of `src/app/api/lyrics/route.ts` with:

```ts
import { NextRequest, NextResponse } from "next/server";

import { resolveLyrics } from "@/lib/lyrics";

export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  const artist = request.nextUrl.searchParams.get("artist") ?? "";
  const track = request.nextUrl.searchParams.get("track") ?? "";
  const album = request.nextUrl.searchParams.get("album") ?? undefined;
  const durationMs = Number(request.nextUrl.searchParams.get("durationMs") ?? "");
  const durationSeconds = Number.isFinite(durationMs) ? durationMs / 1000 : undefined;

  const lyrics = await resolveLyrics({
    artist,
    track,
    album,
    durationSeconds,
  });

  if (!lyrics) {
    return NextResponse.json(
      { found: false, message: "No lyrics found for this track yet." },
      { status: 404 },
    );
  }

  return NextResponse.json({ found: true, lyrics });
}
```

- [ ] **Step 2: Type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: zero errors. (Other errors unrelated to this change can be ignored.)

- [ ] **Step 3: Commit**

```bash
git add src/app/api/lyrics/route.ts
git commit -m "feat(api): return structured lyric lines with romaji"
```

---

## Task 7: Update the UI to render romaji lines + source badge

**Files:**
- Modify: `src/components/yorunote-app.tsx`

- [ ] **Step 1: Update the `LyricsResponse` type**

In `src/components/yorunote-app.tsx`, replace the `LyricsResponse` type (lines 23–37) with:

```ts
type LyricLine = { japanese: string; romaji: string };

type LyricsResponse =
  | {
      found: true;
      lyrics: {
        source: "local" | "lrclib";
        trackName: string;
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
```

- [ ] **Step 2: Replace the lyrics `<pre>` block**

Replace the `lyrics?.found ? (...)` block (lines 324–333) with:

```tsx
              ) : lyrics?.found ? (
                lyrics.lyrics.instrumental ? (
                  <p className="text-sm text-zinc-400">This track is marked as instrumental.</p>
                ) : lyrics.lyrics.lines.length > 0 ? (
                  <div className="space-y-5">
                    <div className="flex items-center justify-between text-xs uppercase tracking-[0.18em] text-zinc-500">
                      <span>{lyrics.lyrics.trackName}</span>
                      <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px]">
                        {lyrics.lyrics.source === "local" ? "YoruNote store" : "LRCLIB"}
                      </span>
                    </div>
                    {lyrics.lyrics.lines.map((line, index) =>
                      line.japanese || line.romaji ? (
                        <div key={index} className="space-y-1">
                          <p className="text-lg leading-8 text-zinc-100">{line.japanese}</p>
                          <p className="text-sm leading-6 text-zinc-400">{line.romaji}</p>
                        </div>
                      ) : (
                        <div key={index} className="h-3" />
                      ),
                    )}
                  </div>
                ) : (
                  <p className="text-sm text-zinc-400">Lyrics exist, but no text is available for this track.</p>
                )
              ) : (
```

- [ ] **Step 3: Type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: zero errors.

- [ ] **Step 4: Smoke-test in dev**

Run:
```bash
npm run dev -- --hostname 0.0.0.0
```

Open `http://127.0.0.1:3000`, connect Spotify, play any track by ヨルシカ (e.g. `夏の肖像`). The lyrics panel should show Japanese lines stacked on romaji with a `YoruNote store` badge. Play a non-Yorushika track — it should show romaji with a `LRCLIB` badge.

Stop the dev server with `Ctrl+C` when done.

- [ ] **Step 5: Commit**

```bash
git add src/components/yorunote-app.tsx
git commit -m "feat(ui): render per-line romaji with source badge"
```

---

## Task 8: Seed script for all Yorushika songs

**Files:**
- Create: `scripts/seed-yorushika-lyrics.ts`
- Modify: `package.json`

- [ ] **Step 1: Write the seed script**

Create `scripts/seed-yorushika-lyrics.ts`:

```ts
import { writeFileSync } from "node:fs";
import { join } from "node:path";

import { findLyrics, lrcToPlainLyrics } from "../src/lib/lyrics";

type SpotifyArtist = { id: string; name: string };
type SpotifyAlbum = { id: string; name: string; tracks: { items: SpotifyTrack[] } };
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
    throw new Error("Set SPOTIFY_ACCESS_TOKEN to a fresh Spotify access token before running this script.");
  }

  const albumsResponse = await spotifyGet<{ items: Array<{ id: string; name: string }> }>(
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
```

- [ ] **Step 2: Add the npm script**

In `package.json` `"scripts"`, add:

```json
"seed:lyrics": "tsx scripts/seed-yorushika-lyrics.ts"
```

- [ ] **Step 3: Verify the script compiles**

Run:
```bash
npx tsx --no-warnings -e "import('./scripts/seed-yorushika-lyrics.ts').catch(() => {})"
```
Expected: exits cleanly with no TypeScript errors. (The actual network call will fail without a token — that's fine for this step.)

- [ ] **Step 4: Commit**

```bash
git add scripts/seed-yorushika-lyrics.ts package.json
git commit -m "feat(seed): add script to populate yorushika-lyrics.json"
```

> **Usage later (manual, not part of CI):** get a fresh Spotify access token (e.g. via your running dev session or `curl`), export it, then run `SPOTIFY_ACCESS_TOKEN=... npm run seed:lyrics`. Commit the regenerated `src/data/yorushika-lyrics.json` when you're happy with it.

---

## Task 9: Harden `getAppUrl` for WSL/dev hosts

**Files:**
- Modify: `src/lib/spotify.ts`
- Modify: `src/lib/spotify.test.ts`
- Modify: `src/app/api/auth/spotify/login/route.ts`
- Modify: `src/app/api/auth/spotify/logout/route.ts`

- [ ] **Step 1: Add the failing test**

Append to `src/lib/spotify.test.ts` (keep existing tests):

```ts
import { getAppUrl } from "./spotify";

describe("getAppUrl", () => {
  it("prefers NEXT_PUBLIC_APP_URL", () => {
    process.env.NEXT_PUBLIC_APP_URL = "http://127.0.0.1:3000";
    expect(getAppUrl("http://0.0.0.0:3000")).toBe("http://127.0.0.1:3000");
  });

  it("rejects the 0.0.0.0 origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl("http://0.0.0.0:3000")).toBe("http://127.0.0.1:3000");
  });

  it("rejects the :: origin", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl("http://[::]:3000")).toBe("http://127.0.0.1:3000");
  });

  it("falls back to 127.0.0.1 when nothing usable is provided", () => {
    process.env.NEXT_PUBLIC_APP_URL = "";
    expect(getAppUrl()).toBe("http://127.0.0.1:3000");
  });
});
```

- [ ] **Step 2: Run the test — verify RED**

Run:
```bash
npx vitest run src/lib/spotify.test.ts
```
Expected: existing tests pass; new `getAppUrl` tests fail.

- [ ] **Step 3: Replace `getAppUrl` in `src/lib/spotify.ts`**

Replace the `getAppUrl` function (lines 115–117) with:

```ts
const UNSAFE_ORIGINS = new Set(["http://0.0.0.0:3000", "http://[::]:3000"]);

export function getAppUrl(origin?: string | null): string {
  const fromEnv = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (fromEnv) {
    return fromEnv;
  }
  if (origin && !UNSAFE_ORIGINS.has(origin)) {
    return origin;
  }
  return "http://127.0.0.1:3000";
}
```

- [ ] **Step 4: Run the tests — verify GREEN**

Run:
```bash
npx vitest run src/lib/spotify.test.ts
```
Expected: all tests pass.

- [ ] **Step 5: Update login + logout routes to use `getAppUrl`**

In `src/app/api/auth/spotify/login/route.ts`, replace:

```ts
const origin = process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin;
```

with:

```ts
const origin = getAppUrl(request.nextUrl.origin);
```

(Add `getAppUrl` to the existing import from `@/lib/spotify`.)

In `src/app/api/auth/spotify/logout/route.ts`, replace:

```ts
return NextResponse.redirect(new URL("/", process.env.NEXT_PUBLIC_APP_URL ?? request.nextUrl.origin));
```

with:

```ts
import { getAppUrl } from "@/lib/spotify";

return NextResponse.redirect(new URL("/", getAppUrl(request.nextUrl.origin)));
```

- [ ] **Step 6: Type-check**

Run:
```bash
npx tsc --noEmit
```
Expected: zero errors.

- [ ] **Step 7: Commit**

```bash
git add src/lib/spotify.ts src/lib/spotify.test.ts src/app/api/auth/spotify/login/route.ts src/app/api/auth/spotify/logout/route.ts
git commit -m "fix(auth): harden getAppUrl against 0.0.0.0 and :: origins"
```

---

## Task 10: Final verification

**Files:** none modified

- [ ] **Step 1: Run the full test suite**

Run:
```bash
npm test
```
Expected: all suites green.

- [ ] **Step 2: Lint**

Run:
```bash
npm run lint
```
Expected: zero errors.

- [ ] **Step 3: Build**

Run:
```bash
npm run build
```
Expected: build completes successfully.

- [ ] **Step 4: Manual end-to-end check**

Run:
```bash
npm run dev -- --hostname 0.0.0.0
```

Then in the browser (`http://127.0.0.1:3000`):

1. Connect Spotify → confirm OAuth round-trip still works.
2. Play a Yorushika track (e.g. `夏の肖像`) → lyrics show with romaji + `YoruNote store` badge.
3. Play any non-Yorushika track → lyrics show with romaji + `LRCLIB` badge.
4. Disconnect → cookie cleared, UI returns to the connect screen.

Stop the dev server with `Ctrl+C`.

- [ ] **Step 5: Final commit (only if Step 1–3 produced fix-ups)**

```bash
git status
```

If there are unrelated changes, commit them with a clear message; otherwise skip.

---

## Self-Review Checklist

- [x] Each task is bite-sized (2–5 minutes per step).
- [x] Every code step shows the actual code to write — no `TBD` / "implement later".
- [x] All file paths are repo-relative from `/home/fajar/yoruNote`.
- [x] TDD enforced: tests written before implementation in every module that has logic.
- [x] Every commit is a logical, revertible unit.
- [x] Type, function, and property names match across tasks (`LyricLine`, `resolveLyrics`, `isYorushikaArtist`, `findStoredSong`, `toRomajiLine`, `toRomajiLines`, `splitLyricText`, `buildLyricLines`, `getAppUrl`).
- [x] Out-of-scope items (synced lyrics, translations, references, DB) are explicitly excluded.
- [x] No secrets checked in. `SPOTIFY_CLIENT_ID` stays in `.env.local`; seed script reads `SPOTIFY_ACCESS_TOKEN` from the shell.