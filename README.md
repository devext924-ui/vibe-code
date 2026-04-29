# Aurora

Aurora is a standalone music app. It has its own domain model, its own
backend (Supabase — Postgres + Storage + Auth), and its own catalog service
layer. It also has a browser-local content store for uploaded audio, so the
app is useful without a licensed external catalog. External sources are
optional read-through providers, isolated behind a boundary: they are
consumed, not assumed.

## Run

```bash
npm install
cp .env.example .env   # fill in whichever providers you want
npm run dev
```

The app runs at `http://127.0.0.1:5173/`.

## Architecture

Aurora is organized as four clearly-separated layers so the core of the app
is never coupled to any one provider.

```
UI (React pages/components)
  ↓  consumes
Domain (src/domain/entities.js) — Aurora-native entity shapes + ids
  ↓  fetched via
Service layer (src/services/*) — library.js, catalog.js, storage.js
  ↓  hits
Server boundary (server/index.js → server/providers/*)
  ↓  dispatches to
Provider registry: aurora (Supabase) + spotify (optional) + ...more
```

## Content strategy

The main catalog flow is app-native:

- `/import` lets a user import real audio files from the device.
- Audio blobs and artwork are stored in IndexedDB by
  [`localContentRepository.js`](src/services/repositories/localContentRepository.js).
- Metadata is normalized into Aurora tracks, albums, artists, and playlists
  via [`library.js`](src/services/library.js).
- Search is run over stored app content with deterministic ranking in
  [`search.js`](src/services/search.js).
- Playback uses the app's own `audioUrl` fields. Uploaded tracks resolve to
  object URLs created from IndexedDB blobs, so they can play on this device
  without network access after import.

### Namespaced ids

Every entity id has the form `{source}:{type}:{raw}`, for example
`aurora:track:b34c...` or `local:track:4c8f...`. The id
itself says which provider owns it, so the catalog middleware can dispatch
every lookup (`/tracks/:id`, `/albums/:id`, `/artists/:id`, …) to the
correct provider with no ambient state.

Sources are defined in [`src/domain/entities.js`](src/domain/entities.js):

- `aurora` — stored in Supabase, fully writable, the canonical source.
- `local` — browser-local uploads and playlists, backed by IndexedDB and
  localStorage.
- `spotify` — read-only external provider, only enabled when explicitly
  opted in.

Only `aurora` and `local` ids are ever persisted to Supabase — external ids
would fail foreign-key constraints and RLS, so `library.js` gates every
write on `isAuroraId()` / `isWritablePlaylist()`.

### Providers

The server-side catalog middleware lives in
[`server/index.js`](server/index.js) and exposes a provider-agnostic REST
shape the frontend consumes:

```
GET /api/catalog/search?q=...
GET /api/catalog/tracks/:id
GET /api/catalog/albums/:id
GET /api/catalog/artists/:id
GET /api/catalog/artists/:id/top-tracks
GET /api/catalog/artists/:id/albums
GET /api/catalog/status
```

Providers live in [`server/providers/`](server/providers/):

- [`aurora.js`](server/providers/aurora.js) — queries Supabase REST / the
  `search_catalog()` RPC, returns Aurora entities.
- [`spotify.js`](server/providers/spotify.js) — optional client-credentials
  read-through provider. It is disabled unless
  `AURORA_ENABLE_EXTERNAL_PROVIDERS=true`.
- [`index.js`](server/providers/index.js) — registry with `providerForId()`
  dispatch and a filtered `availableProviders()` list.

Adding a new provider (YouTube, Apple Music, a self-hosted catalog, …)
means dropping a new file next to these and registering it — no core code
changes.

### Data layer (Supabase)

Migrations in [`supabase/migrations/`](supabase/migrations/):

1. `202604140001_initial_schema.sql` — profiles, artists, albums, tracks,
   playlists, playlist_items, saved_tracks/albums/playlists, recently_played,
   app_preferences, RLS policies, `cover-art` + `track-audio` buckets.
2. `202604160001_app_native_catalog.sql` — adds `external_ids` and
   `external_urls` (jsonb) to catalog tables, `popularity` + `is_explicit`
   on tracks, `language` + `accent` on app_preferences, a
   `playlist-covers` storage bucket with per-owner RLS, and a
   `search_catalog(q, lim)` RPC backed by `pg_trgm` similarity ranking.

### Frontend services

- [`src/services/catalog.js`](src/services/catalog.js) — thin fetch client
  for `/api/catalog/*`. Provider-agnostic.
- [`src/services/library.js`](src/services/library.js) — the library facade
  the UI calls. Normalizes entities, handles playlist mutations, duplicate
  add confirmation results, local imports, and Supabase sync when configured.
- [`src/services/repositories/localContentRepository.js`](src/services/repositories/localContentRepository.js) —
  IndexedDB adapter for uploaded audio blobs, artwork, and metadata.
- [`src/services/search.js`](src/services/search.js) — app-native ranking for
  tracks, albums, artists, and playlists.
- [`src/services/storage.js`](src/services/storage.js) — Supabase Storage
  helper for uploading playlist cover art.
- [`src/services/repositories/supabaseMusicRepository.js`](src/services/repositories/supabaseMusicRepository.js) —
  Supabase read/write adapter.

## Supabase Setup

Aurora does not require Supabase to boot, but enabling it turns on
persistent profiles, playlists, library, preferences, and uploads.

```bash
npm run supabase:start
npm run supabase:reset
npm run supabase:status
```

Copy the local API URL and anon key from `supabase status` into `.env`:

```bash
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=your-local-anon-key
VITE_AURORA_AUTH_MODE=local
```

Set `VITE_AURORA_AUTH_MODE=anonymous` to have Supabase Auth create an
anonymous profile so the library mutations persist remotely.

## Spotify (optional provider)

Aurora runs without Spotify. To enable the Spotify read-through provider,
create a Spotify developer app and add to `.env`:

```bash
AURORA_ENABLE_EXTERNAL_PROVIDERS=true
VITE_AURORA_ENABLE_EXTERNAL_PROVIDERS=true
SPOTIFY_CLIENT_ID=your-client-id
SPOTIFY_CLIENT_SECRET=your-client-secret
SPOTIFY_MARKET=US
SPOTIFY_BOOST_MARKETS=IN
```

Restart `npm run dev` after changing `.env`. The secret stays server-side
(no `VITE_` prefix) — the browser never sees it.

## Audio

`src/services/player.js` is a standalone HTML audio engine (play, pause,
queue, shuffle, repeat, volume, mute, seek, recently-played). Playback
requires a track to carry an Aurora `audioUrl`. Uploaded tracks get one from
the IndexedDB blob store. Tracks without stored audio remain searchable and
can be saved or placed in playlists, but the UI does not pretend they can
stream.

## Offline behavior

Production builds register `public/sw.js`, which caches the app shell and
same-origin static assets with a network-first strategy and cache fallback.
Uploaded audio and artwork are not fetched from the network; they are read
from IndexedDB, so imported tracks remain playable on the same device while
offline. Supabase-only catalog rows still need the backend unless their audio
URL has already been cached by the browser.

## Next phases

Roadmap to build on top of this foundation:

1. **Authenticated users** — promote anonymous sessions to email or OAuth
   sign-in, bind profiles across devices, per-user row ownership.
2. **Remote audio ingestion** — promote local imports into Supabase Storage
   and catalog tables for cross-device libraries.
3. **Server-side search pagination** — keep the local ranker for browser
   uploads and add paginated RPC search for very large Supabase catalogs.
4. **More providers** — YouTube Music, Deezer, self-hosted library; each
   drops into `server/providers/` with the same interface.
5. **Offline cache** — service-worker cache keyed on namespaced ids; the
   id is the source of truth for which rows are safe to cache vs. must be
   refetched.
