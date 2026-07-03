# Vercel Production Readiness

Audit date: 2026-07-03

## Verdict

Status: **NO-GO for production cutover**

The app is close to Vercel-preview-ready, but production launch should wait until the unresolved blockers below are closed and a Vercel Preview deployment passes the smoke checklist.

Production scope has moved beyond the MVP assumptions in `README.md`. The production target is now defined in `docs/PRODUCTION_REQUIREMENTS.md`, including the requirement for a PostgreSQL-backed content store before public launch.

## Findings

### Critical

- None found in the checked-in application code. No database, local filesystem persistence, Docker-only runtime, or committed env secret was found.

### High

- Production data architecture is not implemented yet. `docs/PRODUCTION_REQUIREMENTS.md` now requires PostgreSQL as the source of truth for curated lyrics, romaji, translations, references, favorites, and safe token/session storage.
- Spotify OAuth redirect URIs are not yet registered for Vercel Preview and Production. Register exact callback URLs in the Spotify Dashboard:
  - `https://<preview-domain>/api/auth/spotify/callback`
  - `https://<production-domain>/api/auth/spotify/callback`
- Vercel environment variables are not yet configured or verified. `SPOTIFY_CLIENT_ID` and `NEXT_PUBLIC_APP_URL` must be set for both Preview and Production.
- Spotify access and refresh tokens are stored in an HTTP-only secure cookie, but the cookie payload is base64-encoded rather than encrypted or signed. Before a public production launch, seal the session cookie with a server-only secret or move token storage server-side.
- Vercel Preview smoke tests have not run. Spotify login, image rendering, protected API behavior, and playback/library actions still need to be validated against a real Preview URL.

### Medium

- CI was missing. Added `.github/workflows/ci.yml` to run install, lint, tests, and build on push and pull request.
- `reactStrictMode` was disabled. Enabled it for production hardening.
- Security response headers were missing. Added `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- `npm audit --omit=dev` reports 5 moderate vulnerabilities: `next@16.2.10` -> `postcss <8.5.10` (`GHSA-qx2v-qp2m-jg93`) and `prisma@7.8.0` -> `@prisma/dev` -> `@hono/node-server <1.19.13` (`GHSA-92pp-h63x-v22m`). npm's automatic force-fix would install old, breaking versions, so monitor for patched stable releases instead of applying forced downgrades.
- The original `npm run lint` script linted the entire repository, including docs and large local artifacts. It now targets source, scripts, and config files for a faster, cleaner CI signal.

### Low

- `20260702-2310-53.9172972.mp4` and `image.png` are untracked root-level media files. Confirm whether they are intentional before the next commit.
- Windows Git reports dubious ownership for this WSL path; WSL Git works normally. Use WSL Git for this repo or mark the path as safe in Windows Git if needed.

## Repository Inventory

| Area | Result |
| --- | --- |
| Framework | Next.js 16 TypeScript app using the App Router under `src/app` |
| Package manager | npm with `package-lock.json` |
| API routes | `src/app/api/auth/spotify/**`, `src/app/api/spotify/**`, `src/app/api/lyrics/route.ts` |
| Auth | Custom Spotify OAuth Authorization Code with PKCE; no NextAuth, Clerk, or Supabase auth |
| Data layer | Prisma/PostgreSQL schema and seed importer added; runtime lyrics still read from local JSON/LRCLIB until a database is provisioned and the lyrics API is migrated |
| Env files | `.env.example`; `.env.local` is gitignored and must not be committed |
| Deploy config | No `vercel.json` or Dockerfile required for the current Next.js app |
| Tests | Vitest unit tests under `src/lib/*.test.ts` |
| Docs | `README.md`, `PRD.md`, planning/report docs under `docs/superpowers` |

## Environment Variables

| Name | Required when | Vercel Preview | Vercel Production | Notes |
| --- | --- | --- | --- | --- |
| `SPOTIFY_CLIENT_ID` | Runtime, when Spotify auth or token refresh is used | Required | Required | Public Spotify app client id; no client secret is used because the app uses PKCE |
| `NEXT_PUBLIC_APP_URL` | Runtime, when generating Spotify redirect and return URLs | Required | Required | Must be the exact deployment origin registered in Spotify Dashboard |
| `DATABASE_URL` | Migration/runtime after DB integration | Required for production DB work | Required for production DB work | PostgreSQL connection string |
| `DATABASE_URL_UNPOOLED` | Migration only, provider-dependent | Optional | Optional | Direct Neon connection supplied by the Vercel-managed integration |
| `DIRECT_URL` | Migration only, provider-dependent | Optional | Optional | Use when the provider supplies a separate direct connection |
| `SESSION_SECRET` | Runtime after server-side sessions are implemented | Required before production | Required before production | Signs opaque app session cookies |
| `TOKEN_ENCRYPTION_KEY` | Runtime after encrypted token storage is implemented | Required before production | Required before production | Encrypts Spotify tokens at rest |
| `SPOTIFY_ACCESS_TOKEN` | Local script runtime only | Not required | Not required | Used only by `scripts/seed-yorushika-lyrics.ts`; do not commit or configure for normal deploys |

No `SPOTIFY_CLIENT_SECRET` or `NEXTAUTH_SECRET` is required by the current implementation.

## Vercel Setup Checklist

- [ ] Import the Git repository into Vercel.
- [ ] Confirm Vercel auto-detects Next.js.
- [ ] Set `SPOTIFY_CLIENT_ID` for Preview and Production.
- [ ] Set `NEXT_PUBLIC_APP_URL` for Preview and Production.
- [ ] Register the Preview callback URL in the Spotify Dashboard.
- [ ] Register the Production callback URL in the Spotify Dashboard.
- [ ] Deploy Preview.
- [ ] Run Preview smoke tests.
- [ ] Deploy Production only after blockers are closed.

## Preview Smoke Checklist

- [ ] Homepage loads without console/runtime errors.
- [ ] Spotify login completes and redirects back with `connected=spotify`.
- [ ] Spotify images render from `i.scdn.co` and `image-cdn-ak.spotifycdn.com`.
- [ ] Protected Spotify API routes return 401 when unauthenticated.
- [ ] Playback, queue, device transfer, playlists, top tracks, search, and library save/check actions work when authenticated.
- [ ] Lyrics lookup returns data or a clean 404 message without stack traces.
- [ ] No tokens or stack traces are exposed in API responses.

## Local Quality Gate Results

Completed during this audit:

- [x] `npm run lint` passed via `cmd /c pushd \\wsl$\Ubuntu\home\fajar\yoruNote && npm run lint`
- [x] `npm test` passed via `cmd /c pushd \\wsl$\Ubuntu\home\fajar\yoruNote && npm test` (12 files, 82 tests)
- [x] `npx tsc --noEmit` passed via `cmd /c pushd \\wsl$\Ubuntu\home\fajar\yoruNote && npx tsc --noEmit`
- [x] `npm run build` passed from a clean Windows temp copy at `%TEMP%\yoruNote-vercel-readiness-build`
- [x] `npm audit --omit=dev` checked; see Medium findings for the current PostCSS advisory
- [x] `npm run db:generate` passed after adding Prisma
- [x] `npx prisma validate` passed after adding the production schema
- [x] `npm test` passed after adding the seed mapper (13 files, 84 tests)

Note: running `next build` directly from the WSL UNC path through a temporary drive letter failed with a Turbopack path-root mismatch between `Z:\home\fajar\yoruNote` and `\\wsl$\Ubuntu\home\fajar\yoruNote`. The clean-path temp copy build passed and is a better approximation of Vercel's non-UNC Linux build path.

## Go/No-Go Rationale

Production is **NO-GO** until the production requirements are implemented: database-backed content, Vercel env vars, Spotify Dashboard redirects, Preview smoke tests, and sealed/server-side Spotify token storage. After those items are complete and local/CI quality gates are green, this app can move to a Vercel Preview deployment for final validation.
