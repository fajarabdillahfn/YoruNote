# YoruNote Production Requirements

Date: 2026-07-03
Status: Draft for implementation

## Implementation Progress

As of 2026-07-03:

- [x] Prisma added to the project.
- [x] Initial PostgreSQL schema created in `prisma/schema.prisma`.
- [x] Initial migration SQL generated under `prisma/migrations`.
- [x] Production database/session env names added to `.env.example`.
- [x] JSON-to-production seed mapper added for the current local lyrics dataset.
- [x] Seed script added as `npm run db:seed`.
- [ ] A real local/Preview/Production PostgreSQL database has not been provisioned yet.
- [ ] `npm run db:migrate` has not been applied to a live database yet.
- [ ] Runtime lyrics lookup is not DB-first yet.
- [ ] Spotify token storage is not server-side/encrypted yet.

## Production Thesis

YoruNote should move from a Spotify-connected MVP into a durable companion app for understanding Yorushika songs. Production readiness means more than "deploys on Vercel": the app needs a persistent content model, a safe session strategy, an editorial workflow, clear legal constraints, observable runtime behavior, and repeatable release gates.

The current local JSON lyrics store is acceptable as seed data, but it is not the production source of truth.

## Product Requirements

### Core User Experience

- Users can connect Spotify and see the currently playing Yorushika song.
- Users can browse the curated Yorushika catalog without Spotify playback.
- Users can read synced lyrics when available.
- Users can read romaji per lyric line.
- Users can switch translation language between English and Indonesian.
- Users can open literary/reference notes for a song.
- Users can save favorite songs.
- Users can recover gracefully when Spotify is disconnected, unavailable, or the account is not Premium.

### Launch Content Scope

Production launch should require a curated initial catalog instead of "whatever LRCLIB returns."

Minimum launch catalog:

- At least 20 songs with verified metadata.
- At least 10 songs with synced lyric timing.
- At least 10 songs with romaji.
- At least 5 songs with English translation.
- At least 5 songs with Indonesian translation.
- At least 5 songs with reference notes or interpretation notes.

Preferred first content package:

- One complete album or coherent themed set, rather than scattered individual songs.

### Non-Goals for First Production Release

- No public user-generated translation publishing.
- No moderation queue for community submissions.
- No native mobile app.
- No offline playback.
- No general-purpose lyrics catalog outside the Yorushika focus.

## Data Requirements

### Database Requirement

Production requires PostgreSQL.

Reasons:

- Curated lyrics, romaji, translations, references, and favorites need persistence.
- Content updates should not require redeploying the app.
- Spotify tokens should not remain as plain base64-encoded cookie payloads.
- Future admin/editor workflows need structured content state.
- Search, filtering, and catalog pages need queryable data.

Recommended implementation:

- PostgreSQL managed provider compatible with Vercel deployments.
- Prisma ORM for migrations, generated client, and seed scripts.
- `DATABASE_URL` for runtime and migrations.
- `DIRECT_URL` or `DATABASE_URL_UNPOOLED` only if the provider requires a non-pooled connection for migrations.

### Source of Truth

The database is the source of truth for production content.

The current file below becomes seed/import input only:

- `src/data/yorushika-lyrics.json`

The application may keep a read-only fallback during migration, but production behavior should prefer database content.

### Required Entities

```mermaid
erDiagram
    users ||--o{ spotify_accounts : has
    users ||--o{ user_favorites : saves
    artists ||--o{ albums : has
    albums ||--o{ songs : has
    artists ||--o{ songs : performs
    songs ||--o{ lyric_sources : has
    songs ||--o{ lyric_lines : has
    lyric_lines ||--o{ line_translations : has
    lyric_lines ||--o{ line_annotations : has
    songs ||--o{ song_references : has
    songs ||--o{ user_favorites : saved_as

    users {
        uuid id PK
        text spotify_user_id UK
        text display_name
        text image_url
        text preferred_language
        timestamptz created_at
        timestamptz updated_at
    }

    spotify_accounts {
        uuid id PK
        uuid user_id FK
        text access_token_encrypted
        text refresh_token_encrypted
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }

    artists {
        uuid id PK
        text name
        text name_romaji
        text spotify_id UK
    }

    albums {
        uuid id PK
        uuid artist_id FK
        text spotify_id UK
        text title
        text title_romaji
        text cover_url
        date release_date
    }

    songs {
        uuid id PK
        uuid artist_id FK
        uuid album_id FK
        text spotify_id UK
        text title
        text title_romaji
        text title_english
        int duration_ms
        text cover_url
        text content_status
        timestamptz created_at
        timestamptz updated_at
    }

    lyric_sources {
        uuid id PK
        uuid song_id FK
        text provider
        text provider_id
        text license_note
        text source_url
        timestamptz imported_at
    }

    lyric_lines {
        uuid id PK
        uuid song_id FK
        int line_index
        int start_ms
        int end_ms
        text japanese
        text romaji
        text furigana
    }

    line_translations {
        uuid id PK
        uuid lyric_line_id FK
        text language
        text text
        text status
        timestamptz reviewed_at
    }

    line_annotations {
        uuid id PK
        uuid lyric_line_id FK
        text title
        text body
        text status
    }

    song_references {
        uuid id PK
        uuid song_id FK
        text title
        text author
        text reference_type
        text description
        text source_url
        text status
    }

    user_favorites {
        uuid user_id FK
        uuid song_id FK
        timestamptz created_at
    }
```

### Content Status Values

Songs and editorial records should support lifecycle state:

- `draft`
- `needs_review`
- `published`
- `archived`

Production APIs must only expose published editorial content unless the request is authenticated as an editor.

## Auth And Session Requirements

### Spotify OAuth

- Continue using Spotify Authorization Code with PKCE.
- Keep the callback path as `/api/auth/spotify/callback`.
- Store only non-secret public client config in `NEXT_PUBLIC_*`.
- Do not introduce `SPOTIFY_CLIENT_SECRET` unless the OAuth strategy intentionally changes.

### Token Storage

Production must remove plain base64 token storage.

Accepted approaches:

- Store Spotify tokens encrypted in PostgreSQL, keyed to a server-side user/session record.
- Or seal/encrypt the cookie payload with a server-only secret and rotation plan.

Preferred production direction:

- Create a `users` row after Spotify profile fetch.
- Store encrypted Spotify tokens in `spotify_accounts`.
- Use a signed, HTTP-only session cookie containing only an opaque session/user id.

Required env additions:

- `DATABASE_URL`
- `SESSION_SECRET`
- `TOKEN_ENCRYPTION_KEY`
- `NEXT_PUBLIC_APP_URL`
- `SPOTIFY_CLIENT_ID`

## API Requirements

### Public Read APIs

- Catalog listing.
- Song detail.
- Lyrics for a song.
- Published translations.
- Published references.

These endpoints may be usable without Spotify auth.

### Authenticated APIs

- Spotify session status.
- Playback state and controls.
- Queue operations.
- Device transfer.
- Library check/save.
- User favorites.
- User preferences.

All authenticated APIs must validate the server-side session and return `401` for unauthenticated users.

### Editor/Admin APIs

Not required for first production launch, but the data model must allow a future editor interface.

Initial production content can be imported through scripts and migrations.

## Content And Legal Requirements

Lyrics are the highest-risk content category.

Production requirements:

- Track source and license notes for every lyric import.
- Keep a takedown contact/process documented before public launch.
- Prefer synced lyric metadata from legitimate/community sources with attribution where allowed.
- Avoid scraping official lyric websites.
- Store original romaji, translations, and commentary as curated YoruNote content.
- Keep editorial review history for translations and references.

Launch blocker:

- Do not publicly launch a broad hosted lyric catalog without a documented rights/takedown position.

## Search And Catalog Requirements

Users should be able to:

- Browse all published songs.
- Filter by album.
- Search by Japanese title, romaji title, English title, alias, or Spotify track id.
- See whether each song has synced lyrics, romaji, translations, and references.

Implementation requirements:

- Add normalized title fields.
- Add title aliases.
- Add indexes on `songs.spotify_id`, normalized titles, and album relationships.

## Observability Requirements

Production needs enough visibility to debug without exposing private data.

Required:

- Vercel deployment logs enabled.
- Structured API error logging for server-side failures.
- No Spotify tokens, refresh tokens, cookies, or full lyric payloads in logs.
- Client-visible errors must be user-safe messages.

Recommended:

- Sentry or equivalent error monitoring.
- Uptime check for the production homepage.
- Analytics for core funnel events:
  - app loaded
  - Spotify connected
  - lyrics loaded
  - no lyrics found
  - translation toggled
  - reference opened

## Performance Requirements

- Initial page should load in under 2 seconds on a typical broadband connection.
- Lyrics API p95 under 300 ms for database-backed content.
- Catalog API p95 under 500 ms for the launch catalog.
- Active lyric highlighting should update within 100 ms of local playback progress ticks.
- Database queries must avoid N+1 loading for lyrics, translations, and references.

## Deployment Requirements

### Environments

Required environments:

- Local development.
- Vercel Preview.
- Vercel Production.

Required environment variables:

| Name | Local | Preview | Production | Notes |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | Required | Required | Required | Runtime database connection |
| `DATABASE_URL_UNPOOLED` | Optional | Provider-dependent | Provider-dependent | Direct Neon connection supplied by the Vercel-managed integration |
| `DIRECT_URL` | Optional | Provider-dependent | Provider-dependent | Migration-only direct connection if using Prisma/Vercel naming |
| `SESSION_SECRET` | Required | Required | Required | Signs opaque app session cookies |
| `TOKEN_ENCRYPTION_KEY` | Required | Required | Required | Encrypts Spotify tokens at rest |
| `SPOTIFY_CLIENT_ID` | Required | Required | Required | Spotify OAuth public client id |
| `NEXT_PUBLIC_APP_URL` | Required | Required | Required | Exact deployment origin for redirects |
| `SPOTIFY_ACCESS_TOKEN` | Optional | No | No | Local seed helper only |

### Release Gates

Every production release must pass:

- `npm ci`
- `npm run lint`
- `npm test`
- `npx tsc --noEmit`
- `npm run build`
- Database migration dry run or migration deploy in the target environment.
- Preview smoke test.
- Production smoke test after promotion.

## Implementation Plan

### Phase 1: Database Foundation

Deliverables:

- [x] Add Prisma.
- [x] Add PostgreSQL schema and migrations.
- [ ] Add database client module for runtime app code.
- [x] Add seed/import script for `src/data/yorushika-lyrics.json`.
- [x] Add `.env.example` entries for database and secrets.
- [x] Add tests for import normalization.

Acceptance criteria:

- [ ] `npx prisma migrate dev` creates the local schema.
- [ ] Seed script imports the current JSON song without duplicate rows against a live database.
- [ ] Lyrics can be read from the database in a test.

### Phase 2: Lyrics API Migration

Deliverables:

- Update `src/app/api/lyrics/route.ts` to query database content first.
- Keep LRCLIB as fallback only when database content is missing.
- Keep local JSON fallback temporarily behind a clearly named compatibility helper or remove it after seed works.
- Add tests for DB-first lookup behavior.

Acceptance criteria:

- Current UI still loads lyrics for the seeded song.
- Missing DB lyrics still produce clean fallback behavior.
- API response shape remains compatible with existing components.

### Phase 3: Server-Side Session Storage

Deliverables:

- Add user/session tables or session records.
- Store encrypted Spotify tokens server-side.
- Replace base64 token cookie with an opaque signed session cookie.
- Add token refresh persistence.
- Add tests for unauthenticated, expired-token, and refresh flows.

Acceptance criteria:

- Cookies no longer contain Spotify access or refresh tokens.
- Refresh survives a page reload.
- Protected Spotify APIs still return `401` when disconnected.

### Phase 4: Catalog And Favorites

Deliverables:

- Add catalog APIs.
- Add song detail route/API.
- Add favorites table usage.
- Add browse mode that works without Spotify playback.

Acceptance criteria:

- User can browse published songs while disconnected.
- Authenticated user can save and unsave favorites.
- Catalog exposes coverage status for lyrics, romaji, translations, and references.

### Phase 5: Editorial Content

Deliverables:

- Add translation and reference import format.
- Add review/published status.
- Add English and Indonesian translation display.
- Add reference panel.

Acceptance criteria:

- UI can switch translation language.
- Reference notes render for published songs.
- Draft content is not exposed publicly.

### Phase 6: Production Launch Hardening

Deliverables:

- Configure Vercel Preview and Production env vars.
- Register Spotify Preview and Production callback URLs.
- Add error monitoring.
- Add uptime monitoring.
- Document takedown process.
- Run Preview and Production smoke tests.

Acceptance criteria:

- All release gates pass.
- Preview smoke tests pass.
- Production smoke tests pass.
- `docs/PRODUCTION_READINESS.md` verdict can move from NO-GO to GO.

## Execution Order

Recommended next engineering sequence:

1. Add Prisma and database schema.
2. Import current JSON lyrics into Postgres.
3. Change lyrics lookup to DB-first.
4. Add encrypted Spotify token storage.
5. Add catalog/favorites APIs.
6. Add translation/reference data model and seed format.
7. Wire UI for browse, translation, references, and favorites.
8. Complete Vercel Preview setup.
9. Run smoke tests.
10. Promote to Production.

## Production Go Criteria

YoruNote is production-ready when:

- Database-backed content is the source of truth.
- Spotify tokens are not stored as plain base64 cookie payloads.
- Preview and Production env vars are configured.
- Spotify Dashboard redirect URIs match the deployed origins exactly.
- Launch catalog meets the minimum content scope.
- Copyright/takedown stance is documented.
- Local and CI quality gates pass.
- Preview smoke tests pass.
- Monitoring is enabled.

Until then, the correct production verdict remains **NO-GO**.
