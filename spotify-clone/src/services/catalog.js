/**
 * Aurora catalog client.
 *
 * Talks to the `/api/catalog/*` endpoints exposed by `server/index.js`.
 * Callers here are provider-agnostic: they ask for a track/album/artist
 * by its namespaced id and get back an Aurora entity regardless of
 * whether the data originated in Supabase, local uploads, or another source
 * wired into the provider registry.
 */

const DEFAULT_TYPES = ['track', 'artist', 'album', 'playlist'];
const DEFAULT_SEARCH_LIMIT = 20;

async function apiFetch(path, { signal } = {}) {
  const response = await fetch(`/api/catalog${path}`, {
    signal,
    headers: { Accept: 'application/json' },
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || 'Catalog request failed.';
    const error = new Error(message);
    error.code = payload?.error?.code;
    error.status = response.status;
    throw error;
  }
  return payload;
}

export async function searchCatalog(query, { signal, limit = DEFAULT_SEARCH_LIMIT, types = DEFAULT_TYPES } = {}) {
  const q = String(query || '').trim().replace(/\s+/g, ' ');
  if (!q) {
    return {
      query: '',
      tracks: [],
      artists: [],
      albums: [],
      playlists: [],
    };
  }
  const params = new URLSearchParams({
    q,
    limit: String(Math.max(1, Math.min(50, Number.parseInt(limit, 10) || DEFAULT_SEARCH_LIMIT))),
    type: types.join(','),
  });
  const payload = await apiFetch(`/search?${params}`, { signal });
  return {
    query: payload.query || q,
    providers: payload.providers || [],
    tracks: payload.tracks || [],
    artists: payload.artists || [],
    albums: payload.albums || [],
    playlists: payload.playlists || [],
    totals: payload.totals || {},
  };
}

export async function getCatalogTrack(id, opts) {
  const { data } = await apiFetch(`/tracks/${encodeURIComponent(id)}`, opts);
  return data;
}

export async function getCatalogAlbum(id, opts) {
  const { data } = await apiFetch(`/albums/${encodeURIComponent(id)}`, opts);
  return data;
}

export async function getCatalogArtist(id, opts) {
  const { data } = await apiFetch(`/artists/${encodeURIComponent(id)}`, opts);
  return data;
}

export async function getCatalogArtistTopTracks(id, opts) {
  const { data } = await apiFetch(`/artists/${encodeURIComponent(id)}/top-tracks`, opts);
  return Array.isArray(data) ? data : [];
}

export async function getCatalogArtistAlbums(id, opts) {
  const { data } = await apiFetch(`/artists/${encodeURIComponent(id)}/albums`, opts);
  return Array.isArray(data) ? data : [];
}

export async function getCatalogStatus(opts) {
  return apiFetch('/status', opts);
}
