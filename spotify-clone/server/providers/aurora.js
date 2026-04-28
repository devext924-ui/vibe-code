/**
 * Aurora-native content provider.
 *
 * Wraps the app's own Postgres catalog (via Supabase REST/RPC) and returns
 * already-normalized Aurora entities. This is the *default* provider once
 * the app has real native content — it needs no external catalog credentials and
 * runs entirely against our own schema.
 *
 * The wire format matches exactly what Aurora's frontend expects: every
 * entity has `id`, `type`, `source`, `externalIds`, `externalUrls` and the
 * same nested fields (artists, album, trackIds, ...) that optional providers
 * emit, so sources are interchangeable above this layer.
 *
 * Implementation note: when Supabase isn't configured, this provider
 * returns empty result sets so the catalog stays runnable. Real content
 * population (seeding, admin ingestion) is a separate concern handled by
 * the seed SQL + admin flows, not this read path.
 */

import { ENTITY_TYPES, SOURCES, makeEntityId } from './shared/ids.js';

function readEnv(env, key) {
  return env?.[key] || process.env[key] || '';
}

function auroraId(type, raw) {
  return makeEntityId(SOURCES.AURORA, type, raw);
}

async function fetchSupabase({ url, anonKey, path, params = {} }) {
  const search = new URLSearchParams(params);
  const response = await fetch(`${url}/rest/v1${path}?${search}`, {
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      Accept: 'application/json',
    },
  });
  if (!response.ok) {
    const text = await response.text();
    const err = new Error(text || 'Aurora catalog request failed.');
    err.statusCode = response.status;
    err.code = 'AURORA_REQUEST_FAILED';
    throw err;
  }
  return response.json();
}

async function callSupabaseRpc({ url, anonKey, functionName, body = {} }) {
  const response = await fetch(`${url}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${anonKey}`,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const text = await response.text();
    const err = new Error(text || 'Aurora catalog search failed.');
    err.statusCode = response.status;
    err.code = 'AURORA_SEARCH_FAILED';
    throw err;
  }
  return response.json();
}

function mapArtistRow(row) {
  if (!row?.id) return null;
  return {
    id: auroraId(ENTITY_TYPES.ARTIST, row.id),
    type: ENTITY_TYPES.ARTIST,
    source: SOURCES.AURORA,
    name: row.name || 'Untitled Artist',
    bio: row.bio || '',
    genres: row.genres || [],
    coverUrl: row.cover_url || '',
    coverGradient: row.cover_gradient || '',
    externalIds: row.external_ids || {},
    externalUrls: row.external_urls || {},
  };
}

function mapAlbumRow(row) {
  if (!row?.id) return null;
  return {
    id: auroraId(ENTITY_TYPES.ALBUM, row.id),
    type: ENTITY_TYPES.ALBUM,
    source: SOURCES.AURORA,
    title: row.title || 'Untitled Album',
    releaseYear: row.release_year || null,
    coverUrl: row.cover_url || '',
    coverGradient: row.cover_gradient || '',
    externalIds: row.external_ids || {},
    externalUrls: row.external_urls || {},
  };
}

function mapTrackRow(row) {
  if (!row?.id) return null;
  return {
    id: auroraId(ENTITY_TYPES.TRACK, row.id),
    type: ENTITY_TYPES.TRACK,
    source: SOURCES.AURORA,
    title: row.title || 'Untitled Track',
    albumId: row.album_id ? auroraId(ENTITY_TYPES.ALBUM, row.album_id) : '',
    durationMs: row.duration_ms || 0,
    audioUrl: row.audio_url || '',
    previewUrl: row.audio_url || '',
    coverUrl: row.cover_url || '',
    coverGradient: row.cover_gradient || '',
    trackNumber: row.track_number || 0,
    mood: row.mood || '',
    externalIds: row.external_ids || {},
    externalUrls: row.external_urls || {},
  };
}

function mapPlaylistRow(row) {
  if (!row?.id) return null;
  return {
    id: auroraId(ENTITY_TYPES.PLAYLIST, row.id),
    type: ENTITY_TYPES.PLAYLIST,
    source: SOURCES.AURORA,
    title: row.title || 'Untitled Playlist',
    description: row.description || '',
    visibility: row.visibility || 'private',
    coverUrl: row.cover_url || '',
    coverGradient: row.cover_gradient || '',
    owner: { displayName: row.owner_display_name || 'Aurora' },
  };
}

export function createAuroraProvider(env = process.env) {
  const url = readEnv(env, 'VITE_SUPABASE_URL') || readEnv(env, 'SUPABASE_URL');
  const anonKey =
    readEnv(env, 'VITE_SUPABASE_ANON_KEY') ||
    readEnv(env, 'SUPABASE_ANON_KEY');

  const configured = Boolean(url && anonKey);
  const emptySearch = {
    tracks: [],
    artists: [],
    albums: [],
    playlists: [],
    totals: { tracks: 0, artists: 0, albums: 0, playlists: 0 },
  };

  async function search({ query, limit }) {
    if (!configured) return emptySearch;

    const ranked = await callSupabaseRpc({
      url,
      anonKey,
      functionName: 'search_catalog',
      body: { q: query, lim: limit },
    }).catch(() => emptySearch);
    const tracks = ranked.tracks || [];
    const artists = ranked.artists || [];
    const albums = ranked.albums || [];
    const playlists = ranked.playlists || [];

    return {
      tracks: tracks.map(mapTrackRow).filter(Boolean),
      artists: artists.map(mapArtistRow).filter(Boolean),
      albums: albums.map(mapAlbumRow).filter(Boolean),
      playlists: playlists.map(mapPlaylistRow).filter(Boolean),
      totals: {
        tracks: tracks.length,
        artists: artists.length,
        albums: albums.length,
        playlists: playlists.length,
      },
    };
  }

  async function getTrack(rawId) {
    if (!configured) return null;
    const [row] = await fetchSupabase({
      url,
      anonKey,
      path: '/tracks',
      params: { select: '*', id: `eq.${rawId}`, limit: 1 },
    });
    return mapTrackRow(row);
  }

  async function getAlbum(rawId) {
    if (!configured) return null;
    const [row] = await fetchSupabase({
      url,
      anonKey,
      path: '/albums',
      params: { select: '*', id: `eq.${rawId}`, limit: 1 },
    });
    return mapAlbumRow(row);
  }

  async function getArtist(rawId) {
    if (!configured) return null;
    const [row] = await fetchSupabase({
      url,
      anonKey,
      path: '/artists',
      params: { select: '*', id: `eq.${rawId}`, limit: 1 },
    });
    return mapArtistRow(row);
  }

  async function getArtistTopTracks(rawId) {
    if (!configured) return [];
    const rows = await fetchSupabase({
      url,
      anonKey,
      path: '/track_artists',
      params: {
        select: 'track:tracks(*)',
        artist_id: `eq.${rawId}`,
        limit: 10,
      },
    });
    return rows.map((row) => mapTrackRow(row.track)).filter(Boolean);
  }

  async function getArtistAlbums(rawId) {
    if (!configured) return [];
    const rows = await fetchSupabase({
      url,
      anonKey,
      path: '/album_artists',
      params: {
        select: 'album:albums(*)',
        artist_id: `eq.${rawId}`,
      },
    });
    return rows.map((row) => mapAlbumRow(row.album)).filter(Boolean);
  }

  return {
    name: SOURCES.AURORA,
    configured,
    search,
    getTrack,
    getAlbum,
    getArtist,
    getArtistTopTracks,
    getArtistAlbums,
  };
}
