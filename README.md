# YoruNote

Learn, read, and feel Yorushika songs while listening on Spotify.

## V1 Scope

- Spotify login with OAuth PKCE
- Current Spotify playback metadata
- Basic playback controls for the active Spotify device
- Full lyrics lookup for the currently playing song via LRCLIB

V1 intentionally does **not** synchronize lyrics line-by-line. Synced lyrics, romaji, translations, and literary references come after the playback and lyrics foundation is stable.

## Local Setup

1. Create a Spotify app at <https://developer.spotify.com/dashboard>.
2. Add this redirect URI to the Spotify app:

   ```text
   http://127.0.0.1:3000/api/auth/spotify/callback
   ```

3. Create `.env.local`:

   ```bash
   SPOTIFY_CLIENT_ID=your_spotify_client_id
   NEXT_PUBLIC_APP_URL=http://127.0.0.1:3000
   ```

4. Install and run:

   ```bash
   npm install
   npm run dev
   ```

5. Open <http://127.0.0.1:3000>.

## Connectors

No external deployment connector is required for local V1.

You will need:

- **Spotify Developer app**: required now for OAuth.
- **Vercel**: only needed when deploying the Next.js app.
- **PostgreSQL/Neon/Railway**: not needed for V1; add when favorites, curated song data, translations, or references need persistence.
