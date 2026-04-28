/**
 * Spotify content provider.
 *
 * Implements the catalog provider interface (see `./index.js`) by calling
 * Spotify's Web API and normalizing every response into Aurora's
 * app-native entity shapes. All Spotify-isms (snake_case fields, raw
 * IDs, external_urls, etc.) stop here — callers upstream only ever see
 * Aurora entities.
 */

import { ENTITY_TYPES, SOURCES, makeEntityId } from './shared/ids.js';

const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

// Spotify's /v1/search currently rejects any limit > 10 with a hard 400
// "Invalid limit" (enforced across all types, including tracks). The
// docs still advertise 1–50 but the server-side cap is 10 as of 2026.
const SPOTIFY_SEARCH_MAX_LIMIT = 10;

const DEFAULT_BOOST_MARKETS = ['IN'];

function createHttpError(message, statusCode = 500, code = 'PROVIDER_ERROR') {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.code = code;
  return error;
}

async function readJson(response) {
  const text = await response.text();
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    return { error: { message: text } };
  }
}

function readEnv(env, key) {
  return env?.[key] || process.env[key] || '';
}

function bestImage(images = []) {
  return (
    images.find((image) => image?.width >= 300)?.url ||
    images[0]?.url ||
    ''
  );
}

function smallImage(images = []) {
  return (
    images.find((image) => image?.width >= 64 && image?.width <= 160)?.url ||
    images[0]?.url ||
    ''
  );
}

function stripHtml(value) {
  return String(value || '').replace(/<[^>]*>/g, '').trim();
}

// ─── Normalizers: raw Spotify → Aurora entities ───────────────────────

function mapArtistLite(artist) {
  if (!artist?.id) return null;
  return {
    id: makeEntityId(SOURCES.SPOTIFY, ENTITY_TYPES.ARTIST, artist.id),
    type: ENTITY_TYPES.ARTIST,
    source: SOURCES.SPOTIFY,
    name: artist.name || 'Unknown Artist',
    externalIds: { spotify: artist.id },
    externalUrls: artist.external_urls?.spotify
      ? { spotify: artist.external_urls.spotify }
      : {},
  };
}

function mapArtist(artist) {
  if (!artist?.id) return null;
  const lite = mapArtistLite(artist);
  return {
    ...lite,
    genres: artist.genres || [],
    coverUrl: bestImage(artist.images),
    coverUrlSmall: smallImage(artist.images),
    popularity: artist.popularity || 0,
    followers: artist.followers?.total || 0,
    bio: artist.genres?.length
      ? artist.genres.slice(0, 3).join(', ')
      : 'Artist',
  };
}

function mapAlbumLite(album) {
  if (!album?.id) return null;
  const artists = (album.artists || []).map(mapArtistLite).filter(Boolean);
  return {
    id: makeEntityId(SOURCES.SPOTIFY, ENTITY_TYPES.ALBUM, album.id),
    type: ENTITY_TYPES.ALBUM,
    source: SOURCES.SPOTIFY,
    title: album.name || 'Untitled Album',
    artistIds: artists.map((a) => a.id),
    artists,
    artistNames: artists.map((a) => a.name).join(', '),
    releaseYear: album.release_date?.slice(0, 4) || '',
    releaseDate: album.release_date || '',
    coverUrl: bestImage(album.images),
    coverUrlSmall: smallImage(album.images),
    externalIds: { spotify: album.id },
    externalUrls: album.external_urls?.spotify
      ? { spotify: album.external_urls.spotify }
      : {},
  };
}

function mapAlbum(album) {
  if (!album?.id) return null;
  const base = mapAlbumLite(album);
  const shell = {
    id: album.id,
    name: album.name,
    images: album.images,
    artists: album.artists,
    release_date: album.release_date,
    external_urls: album.external_urls,
  };
  const tracks = (album.tracks?.items || [])
    .map((t) => mapTrack({ ...t, album: t.album || shell }))
    .filter(Boolean);
  return {
    ...base,
    albumType: album.album_type,
    totalTracks: album.total_tracks || 0,
    trackIds: tracks.map((t) => t.id),
    tracks,
    label: album.label || '',
    copyrights: (album.copyrights || []).map((c) => c.text).filter(Boolean),
    description: `${album.album_type || 'Album'} by ${(album.artists || [])
      .map((a) => a.name)
      .join(', ')}`,
  };
}

function mapTrack(track) {
  if (!track?.id) return null;
  const artists = (track.artists || []).map(mapArtistLite).filter(Boolean);
  const album = mapAlbumLite(track.album);

  return {
    id: makeEntityId(SOURCES.SPOTIFY, ENTITY_TYPES.TRACK, track.id),
    type: ENTITY_TYPES.TRACK,
    source: SOURCES.SPOTIFY,
    title: track.name || 'Untitled Track',
    artists,
    artistIds: artists.map((a) => a.id),
    artistNames: artists.map((a) => a.name).join(', '),
    album,
    albumId: album?.id || '',
    albumTitle: album?.title || '',
    durationMs: track.duration_ms || 0,
    audioUrl: track.preview_url || '',
    previewUrl: track.preview_url || '',
    coverUrl: album?.coverUrl || '',
    explicit: Boolean(track.explicit),
    popularity: track.popularity || 0,
    isPlayable: track.is_playable !== false,
    trackNumber: track.track_number || 0,
    discNumber: track.disc_number || 1,
    externalIds: { spotify: track.id },
    externalUrls: track.external_urls?.spotify
      ? { spotify: track.external_urls.spotify }
      : {},
  };
}

function mapPlaylist(playlist) {
  if (!playlist?.id) return null;
  const title = playlist.name || 'Untitled Playlist';
  return {
    id: makeEntityId(SOURCES.SPOTIFY, ENTITY_TYPES.PLAYLIST, playlist.id),
    type: ENTITY_TYPES.PLAYLIST,
    source: SOURCES.SPOTIFY,
    title,
    description:
      stripHtml(playlist.description) ||
      `${playlist.tracks?.total || 0} songs`,
    owner: { displayName: playlist.owner?.display_name || 'Spotify' },
    ownerUserId: playlist.owner?.id || 'spotify',
    visibility: playlist.public ? 'public' : 'unlisted',
    coverUrl: bestImage(playlist.images),
    trackCount: playlist.tracks?.total || 0,
    tracks: [],
    trackIds: [],
    externalIds: { spotify: playlist.id },
    externalUrls: playlist.external_urls?.spotify
      ? { spotify: playlist.external_urls.spotify }
      : {},
  };
}

// ─── Multi-market merge ───────────────────────────────────────────────

function mergeAndRank(responses, limit) {
  const TYPES = ['tracks', 'artists', 'albums', 'playlists'];
  const occurrences = Object.fromEntries(TYPES.map((t) => [t, {}]));
  const byId = Object.fromEntries(TYPES.map((t) => [t, new Map()]));
  const insertionOrder = Object.fromEntries(TYPES.map((t) => [t, new Map()]));
  let orderCounter = 0;
  const totals = Object.fromEntries(TYPES.map((t) => [t, 0]));

  for (const response of responses) {
    for (const type of TYPES) {
      const section = response?.[type];
      if (!section) continue;
      totals[type] = Math.max(totals[type], section.total || 0);
      for (const item of section.items || []) {
        if (!item?.id) continue;
        occurrences[type][item.id] = (occurrences[type][item.id] || 0) + 1;
        const existing = byId[type].get(item.id);
        if (!existing || (item.popularity || 0) > (existing.popularity || 0)) {
          byId[type].set(item.id, item);
        }
        if (!insertionOrder[type].has(item.id)) {
          insertionOrder[type].set(item.id, orderCounter++);
        }
      }
    }
  }

  const result = {};
  for (const type of TYPES) {
    const items = [...byId[type].values()];
    if (type === 'playlists') {
      items.sort(
        (a, b) =>
          insertionOrder[type].get(a.id) - insertionOrder[type].get(b.id),
      );
    } else {
      items.sort((a, b) => {
        const aScore =
          (a.popularity || 0) + (occurrences[type][a.id] > 1 ? 5 : 0);
        const bScore =
          (b.popularity || 0) + (occurrences[type][b.id] > 1 ? 5 : 0);
        if (bScore !== aScore) return bScore - aScore;
        return (
          insertionOrder[type].get(a.id) - insertionOrder[type].get(b.id)
        );
      });
    }
    result[type] = { items: items.slice(0, limit), total: totals[type] };
  }
  return result;
}

// ─── Provider factory ────────────────────────────────────────────────

export function createSpotifyProvider(env = process.env) {
  const clientId =
    readEnv(env, 'SPOTIFY_CLIENT_ID') ||
    readEnv(env, 'VITE_SPOTIFY_CLIENT_ID');
  const clientSecret = readEnv(env, 'SPOTIFY_CLIENT_SECRET');
  const market =
    (readEnv(env, 'SPOTIFY_MARKET') || readEnv(env, 'VITE_SPOTIFY_MARKET') || 'US')
      .toString()
      .trim()
      .toUpperCase();
  const boostMarkets = (readEnv(env, 'SPOTIFY_BOOST_MARKETS') || '')
    .split(',')
    .map((m) => m.trim().toUpperCase())
    .filter(Boolean);

  let cachedToken = '';
  let tokenExpiresAt = 0;

  const configured = Boolean(clientId && clientSecret);

  async function getAccessToken() {
    if (!configured) {
      throw createHttpError(
        'Spotify provider is not configured. Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET.',
        503,
        'PROVIDER_NOT_CONFIGURED',
      );
    }
    if (cachedToken && Date.now() < tokenExpiresAt) return cachedToken;

    const response = await fetch(SPOTIFY_TOKEN_URL, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: new URLSearchParams({ grant_type: 'client_credentials' }),
    });

    const body = await readJson(response);
    if (!response.ok) {
      throw createHttpError(
        body?.error_description ||
          body?.error?.message ||
          'Spotify could not issue an access token.',
        response.status,
        'PROVIDER_AUTH_FAILED',
      );
    }

    cachedToken = body.access_token;
    tokenExpiresAt =
      Date.now() + Math.max(0, (body.expires_in || 3600) - 60) * 1000;
    return cachedToken;
  }

  async function apiFetch(path) {
    const token = await getAccessToken();
    const response = await fetch(`${SPOTIFY_API_BASE}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    const body = await readJson(response);
    if (!response.ok) {
      if (response.status === 401) {
        cachedToken = '';
        tokenExpiresAt = 0;
      }
      throw createHttpError(
        body?.error?.message || 'Provider request failed.',
        response.status,
        response.status === 429
          ? 'PROVIDER_RATE_LIMITED'
          : 'PROVIDER_REQUEST_FAILED',
      );
    }
    return body;
  }

  async function rawSearch({ query, types, limit, market: scopedMarket }) {
    const params = new URLSearchParams({
      q: query,
      type: types.join(','),
      limit: String(Math.min(SPOTIFY_SEARCH_MAX_LIMIT, limit)),
    });
    if (scopedMarket) params.set('market', scopedMarket);
    return apiFetch(`/search?${params}`);
  }

  async function search({ query, types, limit }) {
    if (!configured) {
      return { tracks: [], artists: [], albums: [], playlists: [] };
    }
    const safeLimit = Math.max(
      1,
      Math.min(SPOTIFY_SEARCH_MAX_LIMIT, Math.floor(Number(limit)) || 10),
    );

    const searches = [
      rawSearch({ query, types, limit: safeLimit }).catch((err) => {
        console.warn('[spotify] global search failed:', err.message);
        return null;
      }),
      ...boostMarkets.map((m) =>
        rawSearch({ query, types, limit: safeLimit, market: m }).catch((err) => {
          console.warn(`[spotify] ${m} market search failed:`, err.message);
          return null;
        }),
      ),
    ];

    const responses = (await Promise.all(searches)).filter(Boolean);
    if (!responses.length) {
      throw createHttpError(
        'All search requests failed. Please try again.',
        502,
        'PROVIDER_SEARCH_FAILED',
      );
    }

    const merged = mergeAndRank(responses, safeLimit);
    return {
      tracks: (merged.tracks?.items || []).map(mapTrack).filter(Boolean),
      artists: (merged.artists?.items || []).map(mapArtist).filter(Boolean),
      albums: (merged.albums?.items || []).map(mapAlbum).filter(Boolean),
      playlists: (merged.playlists?.items || []).map(mapPlaylist).filter(Boolean),
      totals: {
        tracks: merged.tracks?.total || 0,
        artists: merged.artists?.total || 0,
        albums: merged.albums?.total || 0,
        playlists: merged.playlists?.total || 0,
      },
    };
  }

  async function getTrack(rawId) {
    const raw = await apiFetch(
      `/tracks/${rawId}${market ? `?market=${market}` : ''}`,
    );
    return mapTrack(raw);
  }

  async function getAlbum(rawId) {
    const raw = await apiFetch(
      `/albums/${rawId}${market ? `?market=${market}` : ''}`,
    );
    return mapAlbum(raw);
  }

  async function getArtist(rawId) {
    const raw = await apiFetch(`/artists/${rawId}`);
    return mapArtist(raw);
  }

  async function getArtistTopTracks(rawId) {
    const raw = await apiFetch(
      `/artists/${rawId}/top-tracks?market=${market}`,
    );
    return (raw.tracks || []).map(mapTrack).filter(Boolean);
  }

  async function getArtistAlbums(rawId, { limit = 20, includeGroups = 'album,single' } = {}) {
    const params = new URLSearchParams({
      limit: String(limit),
      include_groups: includeGroups,
    });
    const raw = await apiFetch(`/artists/${rawId}/albums?${params}`);
    return (raw.items || []).map(mapAlbum).filter(Boolean);
  }

  return {
    name: SOURCES.SPOTIFY,
    configured,
    boostMarkets: configured ? (boostMarkets.length ? boostMarkets : DEFAULT_BOOST_MARKETS) : [],
    search,
    getTrack,
    getAlbum,
    getArtist,
    getArtistTopTracks,
    getArtistAlbums,
  };
}
