# PRD — YoruNote

**Project Name:** YoruNote
**Tagline:** Learn, read, and feel Yorushika songs.
**Status:** Draft v1.1 (reviewed)
**Last Updated:** 2026-07-02

---

## 1. Background

Yorushika songs contain:

- Japanese lyrics
- Difficult kanji
- Literary references (novels, poems, classical literature)
- Hidden meanings and recurring narratives across albums

Most fans outside Japan cannot:

- Read kanji
- Understand lyrics while listening
- Recognize the literary references

Spotify provides music playback but not:

- Romaji
- Translations
- Literary notes
- Synchronized explanations

YoruNote aims to be a **companion app** while listening to Yorushika songs — not a replacement for Spotify.

---

## 2. Problem Statement

Fans want to:

- Listen to songs from Spotify
- Read romaji
- Understand meaning
- Learn Japanese
- Discover literary references

Current solutions fall short:

| Solution | Gap |
| --- | --- |
| Spotify | Audio only; JP lyrics without romaji/translation |
| Genius | Incomplete coverage, no sync, no romaji |
| Lyric websites | No synchronization with playback |
| Fan translations | Scattered across Reddit, Tumblr, YouTube comments |

---

## 3. Goals and Non-Goals

### Primary Goals

1. Play or control Yorushika songs via Spotify.
2. Display lyrics for the currently playing song.
3. Display romaji for every line.
4. Display English and Indonesian translations.
5. Display literary references per song.

### Secondary Goals

- Learn Japanese vocabulary from lyrics.
- Save favorite songs.
- Share lyric snippets.
- Discover references and the stories behind albums.

### Non-Goals (MVP)

- Not a general-purpose lyrics app (Yorushika-focused catalog).
- No offline playback (Spotify SDK limitation).
- No mobile native apps (responsive web only).
- No user-generated translations moderation system (curated content first).

### Success Metrics

- A user can go from landing page to current-song lyrics in under 60 seconds.
- V2 lyric line highlight accuracy within ±500ms of audio.
- 20+ songs fully covered (lyrics + romaji + translation) at launch.
- Weekly returning users (target defined post-launch).

---

## 4. Target Users

### Primary

- Yorushika fans outside Japan
- Japanese music fans
- Japanese language learners

### Secondary

- Anime fans (Yorushika theme songs)
- Literature enthusiasts

---

## 5. User Personas

### Persona 1 — Fajar, 29

- Indonesian, Spotify Premium user
- Cannot read kanji
- Loves Yorushika

> "I love the song but I don't know what it means."

### Persona 2 — Japanese learner

- Studying JLPT N4–N3
- Uses music as study material

> "I want furigana and romaji so I can read along."

---

## 6. MVP Scope

### Feature 1 — Spotify Login

User logs in via Spotify OAuth (Authorization Code + PKCE).

> As a Spotify user, I want to connect my account, so I can play songs.

Acceptance criteria:

- OAuth flow with `streaming`, `user-read-playback-state`, `user-modify-playback-state`, `user-read-recently-played` scopes.
- Token refresh handled server-side; tokens never exposed in client bundle.
- Clear error state for non-Premium accounts (SDK requires Premium).

### Feature 2 — Song Player

Display: cover image, title, artist, album.
Controls: play, pause, seek, progress bar.

Acceptance criteria:

- Playback via Spotify Web Playback SDK inside the browser.
- Progress bar interpolated client-side (SDK reports position on state change, not continuously).

### Feature 3 — Synchronized Lyrics

Display the current lyric line, highlighted, with context lines above/below.

```text
00:42

雪の降る町で
Yuki no furu machi de
In the town where snow falls
```

Acceptance criteria:

- Line highlight follows playback within ±500ms.
- Auto-scroll to active line; manual scroll pauses auto-scroll temporarily.
- Graceful fallback when no synced lyrics exist (static lyrics or "not available").

### Feature 4 — Romaji

Every line includes Japanese + romaji. Romaji is generated via a morphological analyzer (kuromoji/kuroshiro) and manually corrected where needed (song lyrics have irregular readings).

### Feature 5 — Translation

- English and Indonesian, switchable per user preference.
- Stored per-line, per-language (see data model).

### Feature 6 — Song Information

Per-song reference panel:

```text
Song: 都落ち (Miyako-ochi)

Reference:
Novel "Snow Country" (雪国)
Author: Yasunari Kawabata

Theme: Loneliness, winter, distance
```

---

## 7. Future Features (Post-MVP)

- **Vocabulary Mode** — tap a word (雪国) to see a breakdown (雪 = snow, 国 = country) via Jotoba API.
- **Furigana** — kana readings above kanji.
- **Reading Mode** — full lyrics without playback.
- **Literature Mode** — deep-dive pages for referenced works (Fahrenheit 451, Flowers for Algernon, The Old Man and the Sea).
- **Flashcards** — save vocabulary with spaced repetition.
- **Quiz Mode** — hide romaji/translation to test reading.

---

## 8. User Flow

```mermaid
flowchart TD
    openApp[Open app] --> login[Login with Spotify]
    login --> premiumCheck{Premium account?}
    premiumCheck -->|No| limited[Metadata plus lyrics browse only]
    premiumCheck -->|Yes| choose[Choose song]
    choose --> play[Play song]
    play --> sync[Lyrics synchronize]
    sync --> read[Read romaji and translation]
    read --> refs[Open references]
```

---

## 9. Screens

### Home

- Recently played (from Spotify API)
- Yorushika catalog (albums, songs)
- Search within catalog

### Player

- Cover art, title, album
- Playback controls
- Synced lyrics (JP / romaji / translation), current line highlighted
- Toggle: show/hide romaji, translation language switch

### Reference

- Referenced work (title, author, year)
- Themes
- Explanation of the connection to the song

---

## 10. Technical Architecture

### Decision: Next.js full-stack for MVP

The original draft listed NestJS or Go Fiber. For MVP, a separate backend is unnecessary overhead — Next.js API routes / server actions can handle OAuth token exchange, catalog CRUD, and lyric delivery. Extract a dedicated backend (NestJS) only if/when real-time or heavy processing needs appear.

```mermaid
flowchart LR
    subgraph client [Browser]
        ui[Next.js UI plus Web Playback SDK]
    end
    subgraph server [Next.js Server]
        api[API routes and server actions]
        auth[Spotify OAuth token handling]
    end
    subgraph external [External]
        spotify[Spotify API]
        lrclib[LRCLIB]
        jotoba[Jotoba API]
    end
    db[(PostgreSQL)]

    ui --> api
    api --> auth
    auth --> spotify
    ui -->|playback| spotify
    api --> db
    api --> lrclib
    api --> jotoba
```

### Stack

- **Frontend:** Next.js 15 (App Router), Tailwind CSS, shadcn/ui, Zustand
- **Backend:** Next.js API routes (MVP); NestJS later if needed
- **Database:** PostgreSQL (Prisma or Drizzle ORM)
- **Auth:** Spotify OAuth (Authorization Code + PKCE), session via httpOnly cookies
- **Deployment:** Vercel (app) + Neon/Railway (PostgreSQL)
- **AI (optional):** OpenAI API for draft translations, human-reviewed before publish

---

## 11. External APIs

| API | Purpose | Notes |
| --- | --- | --- |
| Spotify Web API | Auth, track metadata, recently played | Dev-mode apps limited to 25 allowlisted users until quota extension approved |
| Spotify Web Playback SDK | In-browser playback | Premium only |
| LRCLIB | Timestamped (LRC) lyrics | Community-sourced, free, no key required |
| Jotoba API | Japanese dictionary lookups | For Vocabulary Mode (post-MVP) |
| Jisho | Dictionary fallback | Optional, unofficial API |

---

## 12. Data Model

```mermaid
erDiagram
    songs ||--o{ lyric_lines : has
    lyric_lines ||--o{ line_translations : has
    songs ||--o{ song_references : has
    users ||--o{ favorites : has
    songs ||--o{ favorites : in

    songs {
        uuid id PK
        text spotify_id UK
        text title
        text title_ja
        text album
        text cover_url
        int duration_ms
    }
    lyric_lines {
        uuid id PK
        uuid song_id FK
        int line_index
        int timestamp_ms
        text japanese
        text romaji
        text furigana
    }
    line_translations {
        uuid id PK
        uuid line_id FK
        text language
        text text
    }
    song_references {
        uuid id PK
        uuid song_id FK
        text title
        text author
        text description
        text source_url
    }
    users {
        uuid id PK
        text spotify_user_id UK
        text display_name
        text preferred_language
    }
    favorites {
        uuid user_id FK
        uuid song_id FK
        timestamptz created_at
    }
```

Notes:

- Translations live in a separate table keyed by `(line_id, language)` so new languages require no schema change.
- `furigana` is nullable now, filled when the Furigana feature ships.
- `line_index` preserves order for lines sharing a timestamp.

---

## 13. Non-Functional Requirements

### Performance

- Page load < 2s (LCP)
- Lyric highlight update < 100ms after position tick (client-side interpolation)

### Availability

- 99% uptime target

### Responsive

- Mobile-first layout; the primary use case is phone-in-hand while listening.

### Security

- Spotify tokens stored server-side / httpOnly cookies only.
- No secrets in the client bundle.

---

## 14. Risks

### 1. Lyrics copyright — highest risk

Official lyrics cannot be legally redistributed at scale (JASRAC-managed).

Mitigations:

- Source synced lyrics from LRCLIB (community-contributed) rather than hosting scraped official text.
- User-imported lyrics mode (user supplies their own LRC file, stored per-user).
- Partial display / educational-use framing.
- Original romaji, translations, and literary commentary are our own derivative educational content — lower risk than verbatim lyrics, but not zero; keep takedown process ready.

### 2. Spotify developer quota

New Spotify apps run in Development Mode: max 25 allowlisted users. Quota extension approval is slow and not guaranteed for hobby apps. **MVP should assume Development Mode** (personal + friends use).

### 3. Premium requirement

Web Playback SDK requires Spotify Premium. Free users get a degraded mode: browse lyrics/references without playback.

### 4. Sync accuracy

Spotify SDK does not stream position continuously; position must be interpolated between state events. Drift is possible after seeking or buffering — re-sync on every `player_state_changed` event.

### 5. Content workload

Every song needs lyrics + romaji + 2 translations + references. This is manual editorial work. Start with one album (e.g. だから僕は音楽を辞めた) rather than the full discography.

---

## 15. MVP Milestones

### V1 — Playback and open lyrics foundation

- Spotify OAuth login
- Spotify active-device player controls (play/pause/seek/progress)
- Song metadata display
- Full lyrics lookup for the currently playing song
- No synchronized lyric highlighting yet

### V2 — Synced lyrics

- LRC ingestion (LRCLIB + manual)
- Synchronized lyric display with highlight and auto-scroll
- Romaji per line

### V3 — Translation

- English + Indonesian per-line translations
- Language toggle

### V4 — References

- Reference panel per song
- Literary notes for the seeded album

---

## 16. Stretch Goal (Very Yorushika)

```text
Snow Country

[play]

Lyrics with romaji and translation...

Reference:
Snow Country by Yasunari Kawabata

Theme:
Winter / Distance / Regret

Illustration:
Gentou-style artwork
```

At that point the app is no longer "Spotify + lyrics" — it becomes **a companion for understanding Yorushika**.

---

## 17. Open Questions

1. Should the MVP hard-require Premium, or ship the read-only browse mode for free users from day one?
2. Which album to seed first?
3. Translations: curate existing fan translations (with permission/credit) or write in-house?
4. Is Indonesian translation launch-blocking, or can English ship first?
