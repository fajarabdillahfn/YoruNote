# Bug Report — Lyrics scroll resets to top on page refresh

**Status:** Open
**Severity:** Medium (annoying; core feature works)
**Affects:** YoruNote V1 + synced-lyrics additions
**Reporter:** user
**Repro video:** `/home/fajar/yoruNote/20260702-2310-53.9172972.mp4`

---

## 1. Symptom

On page refresh (and on initial load), the lyrics panel:

1. Briefly scrolls down to the active (highlighted) line, then
2. Snaps back to the top of the lyrics (scrollTop = 0)

After that first glitch, everything works correctly during normal playback — when the active line naturally advances due to song progress, the panel re-centers on the new line and stays there.

The user describes it as:
> "scroll to the highlighted lyric then get back to top again"
> "when the lyric is not change after the refresh, it scroll to top again. but if the lyric's line change after periodical refresh, it works perfect"

## 2. Reproduction

1. `npm run dev` (already running on WSL with `--hostname 0.0.0.0`)
2. Open `http://127.0.0.1:3000`, connect Spotify
3. Play `夏の肖像` by ヨルシカ (any song with synced lyrics in the local store or LRCLIB works)
4. Pause so playback is mid-song at e.g. 0:55
5. Hard-refresh the browser (Ctrl+Shift+R)
6. **Observe:** the lyrics panel briefly centers on the current line, then snaps to the top of the lyrics

After the glitch, play/resume: active-line highlight and auto-scroll work correctly.

## 3. What works (do not regress)

- Active line highlight (bg + ring + larger text) on the current line
- Auto-scroll to active line when progress crosses a line boundary during playback
- Local 250 ms progress ticker (smooth highlight movement between 8 s Spotify polls)
- Title romaji + English display under the song title
- Manual scroll pauses auto-scroll for 4 s
- Seek via the progress bar resumes auto-scroll

## 4. What has already been tried (and did NOT fix it)

All in `src/components/yorunote-app.tsx`:

1. Switched from `useEffect` to `useLayoutEffect` so the scroll runs after DOM commit
2. Wrapped scroll in `requestAnimationFrame` to defer past paint
3. Gated the scroll to only fire on (a) lyrics identity change, OR (b) active line jumping forward — same-line progress ticks do not re-scroll
4. Made the active line styling size-stable (no `text-base` ↔ `text-xl` swap) so the line height never changes when active state flips
5. Added inline `style={{ scrollBehavior: "auto" }}` on the container
6. Disabled React Strict Mode via `reactStrictMode: false` in `next.config.ts`
7. Disabled browser scroll restoration via `window.history.scrollRestoration = "manual"` in a mount effect
8. Added inline `style={{ overflowAnchor: "none" }}` on the container to disable browser scroll anchoring
9. Switched from `container.scrollTop = X` to `container.scrollTo({ top: X, behavior: "auto" })`
10. Apply scroll up to four times on lyrics identity change: sync, next rAF, rAF-after-that, 80 ms timeout — to survive late DOM mutations (font decode, image load, hydration microtasks)

After all of these, the bug persists: scroll lands on the active line, then snaps to top.

## 5. Current relevant code

**File:** `src/components/yorunote-app.tsx`

**Refs and scroll state (around line 89–95):**
```tsx
const lyricsScrollRef = useRef<HTMLDivElement | null>(null);
const lineRefs = useRef<Array<HTMLDivElement | null>>([]);
const autoScrollEnabled = useRef(true);
const lastScrolledKeyRef = useRef<string | null>(null);
const lastScrolledIndexRef = useRef<number>(-1);
```

**Mount effect that disables browser scroll restoration (around line 145):**
```tsx
useEffect(() => {
  if (typeof window !== "undefined" && window.history?.scrollRestoration) {
    window.history.scrollRestoration = "manual";
  }
}, []);
```

**Auto-scroll useLayoutEffect (current state, around line 140):**
```tsx
useLayoutEffect(() => {
  if (!lyricsKey) return;
  if (activeLineIndex < 0) return;

  const lyricsChanged = lastScrolledKeyRef.current !== lyricsKey;
  const previousIndex = lastScrolledIndexRef.current;
  const lineJumpedForward = previousIndex !== activeLineIndex && activeLineIndex > previousIndex;

  if (!lyricsChanged && !lineJumpedForward) return;
  if (!lyricsChanged && !autoScrollEnabled.current) return;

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
```

**Lyrics container (around line 411):**
```tsx
<div
  ref={lyricsScrollRef}
  style={{ scrollBehavior: "auto", overflowAnchor: "none" }}
  className="max-h-[28rem] overflow-y-auto rounded-3xl border border-white/10 bg-black/30 p-5"
>
```

**Lyrics load effect (around line 247) — note the synchronous `lineRefs.current = []`:**
```tsx
async function loadLyrics() {
  setIsLoadingLyrics(true);
  try {
    ...
    const data = await fetchJson<LyricsResponse>(`/api/lyrics?${query}`, { ... });
    setLyrics(data);
    lineRefs.current = [];  // <-- before re-render
  } catch { ... }
}
void loadLyrics();
```

## 6. Hypotheses to investigate (in rough order of likelihood)

The bug is **specific to initial load / refresh** — subsequent progress ticks work fine. So the reset happens *between* the moment the lyrics panel first renders and a short time later.

1. **Browser scroll anchoring is still active despite `overflow-anchor: none`.** Maybe the inner `<div className="relative pt-2">` (the one that wraps the lyric lines) is the anchor target, not the container. Try adding `overflow-anchor: none` to it as well, or to the panel wrapper above.

2. **The `position: relative` on the inner lyrics div is creating a containing block that the browser uses for scroll anchoring.** Try removing `relative` from the inner div.

3. **Tailwind `max-h-[28rem]` is not what we think.** The container might actually be sizing to its content (unbounded height) instead of capping at 28rem. If the container becomes `height: auto` briefly during the cover image decode, then collapses to 448px after, the scrollTop could be clamped to 0 by the browser. Try replacing `max-h-[28rem]` with `h-[28rem]` to lock the height.

4. **The Next.js `<Image>` component for the cover art triggers a layout reflow that bumps the lyrics container.** When the cover image loads asynchronously, the row height may change briefly, and because the lyrics container sits in a grid, the container's effective height changes. The browser's scroll-restoration/anchoring may then reset scrollTop. Try replacing the `<Image>` with a plain `<img>` to eliminate the optimization, or give the image explicit fixed dimensions that survive any reflow.

5. **`setLyrics(data)` followed immediately by `lineRefs.current = []` causes a subtle issue with React 18's automatic batching in dev.** The state update is queued, and React might commit the lyrics panel twice (once before, once after the ref array reset), causing a flicker. Try moving `lineRefs.current = []` inside the layout effect that uses it, so it runs at the right time.

6. **The scroll really IS sticking, but a parent element's scroll position is changing.** The grid layout has `align-items: stretch` by default, so when the left panel's content height changes (cover image loads), the right panel's effective height changes too, possibly with the container's overflow context recomputing. Add explicit `align-items: start` to the grid.

7. **There's an autofocus / scrollIntoView somewhere we missed.** Grep the codebase for any remaining `scrollIntoView`, `scrollTo`, `scrollTop`, `.focus()` calls (especially in any third-party component or auto-imported library).

8. **The local progress ticker is briefly pushing progress back to 0.** Look at the `useEffect` for `playback?.progress_ms, is_playing, duration` (around line 109). On mount it sets progress = 0, then the playback fetch sets it to the real value. If a re-render between those two moments computes `activeLineIndex = -1` and the layout effect's gate logic is subtly wrong, the early return might not fire as expected.

## 7. Suggested debugging approach

Add a temporary log in `scrollToActive` and in any place that mutates `lyricsScrollRef.current.scrollTop`:

```tsx
const scrollToActive = () => {
  const el = lineRefs.current[activeLineIndex];
  const container = lyricsScrollRef.current;
  if (!el || !container) {
    console.log("[scroll] missing ref", { activeLineIndex });
    return;
  }
  const targetTop = el.offsetTop - container.clientHeight / 2 + el.offsetHeight / 2;
  const before = container.scrollTop;
  container.scrollTo({ top: Math.max(0, targetTop), behavior: "auto" });
  console.log("[scroll] set", { activeLineIndex, targetTop, before, after: container.scrollTop, h: container.clientHeight, sh: container.scrollHeight });
  ...
};
```

Then add a `scroll` listener on the container that logs whenever scrollTop changes:

```tsx
useEffect(() => {
  const c = lyricsScrollRef.current;
  if (!c) return;
  const log = () => console.log("[scroll-event]", { top: c.scrollTop, h: c.clientHeight, sh: c.scrollHeight });
  c.addEventListener("scroll", log);
  return () => c.removeEventListener("scroll", log);
}, []);
```

This will reveal *what* is setting scrollTop to 0 after our scroll. The timing of the second log line will identify the culprit (image decode event, layout effect re-run, etc.).

## 8. Constraints

- Do **not** remove the sync/highlight feature — it works perfectly during playback
- Do **not** remove the local progress ticker (250 ms) — that's what makes the active line move smoothly between Spotify polls
- The fix must work when the user refreshes mid-song (playback state restored from Spotify at a non-zero progress_ms)
- Keep the "manual scroll pauses auto-scroll for 4 s" behavior
- All existing tests must continue to pass (41 tests, 6 files)
- `npm run build` must succeed

## 9. Out of scope

- Changing the lyrics storage strategy
- Adding new translation/reference features
- Mobile-specific scroll behavior
- Anything that requires changing the Spotify API integration

## 10. Files to read first

1. `src/components/yorunote-app.tsx` — the entire file is relevant (~480 lines)
2. `src/lib/lyrics.ts` — to understand the data shape (`LyricsResult`, `LyricLine.times`)
3. `src/data/yorushika-lyrics.json` — to see the synced LRC structure
4. `docs/superpowers/plans/2026-07-03-romaji-yorushika-json-store.md` — for context on the sync feature

## 11. How to test the fix

1. Hard-refresh (`Ctrl+Shift+R`) mid-song → no scroll glitch
2. Let the song play normally → active line follows progress smoothly
3. Manually scroll the lyrics panel → auto-scroll pauses 4 s, then resumes
4. Click the seek bar to jump → auto-scroll resumes immediately
5. Switch to a different song → lyrics panel centers on the new active line, no top-snap
6. Repeat the refresh test 3–5 times to make sure it's stable

If the fix requires changing the data flow (e.g., adding a key to the lyrics container, changing how activeLineIndex is derived, or restructuring the layout effect), make sure to update the unit tests in `src/lib/lyric-lines.test.ts`, `src/lib/lrc-parser.test.ts`, and `src/lib/lyrics.test.ts` to cover the new behavior.