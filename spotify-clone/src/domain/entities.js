/**
 * Aurora app-native domain model.
 *
 * This module defines the canonical entity shapes the whole app renders.
 * The frontend, library, hooks, and components only ever deal with these
 * shapes — raw provider responses are normalized at the boundary
 * (see `src/services/catalog.js` and `server/providers/*`) before reaching
 * anything here.
 *
 * IDs follow the `{source}:{type}:{raw}` convention so a track from
 * Supabase is `aurora:track:<uuid>` and a browser-local upload is
 * `local:track:<id>`. Parsing the source out of an ID is how the app
 * decides which provider to ask for details, without leaking any
 * provider-specific fields into the rendering layer.
 */

export const ENTITY_TYPES = Object.freeze({
  USER: 'user',
  TRACK: 'track',
  PLAYLIST: 'playlist',
  ALBUM: 'album',
  ARTIST: 'artist',
});

export const SOURCES = Object.freeze({
  AURORA: 'aurora', // app-native, stored in our Postgres
  SPOTIFY: 'spotify', // optional external provider
  LOCAL: 'local', // browser-local uploads and drafts
});

const ID_SEPARATOR = ':';

export function slugify(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Compose a namespaced entity id: `source:type:raw`. */
export function makeEntityId(source, type, raw) {
  if (!source || !type || raw == null || raw === '') return '';
  return `${source}${ID_SEPARATOR}${type}${ID_SEPARATOR}${raw}`;
}

/** Parse a namespaced entity id. Returns { source, type, raw } or null. */
export function parseEntityId(id) {
  if (!id || typeof id !== 'string') return null;
  const parts = id.split(ID_SEPARATOR);
  if (parts.length < 3) return null;
  const [source, type, ...rest] = parts;
  if (!source || !type || !rest.length) return null;
  return { source, type, raw: rest.join(ID_SEPARATOR) };
}

/** Extract the source from a namespaced id, or return a default. */
export function entitySource(id, fallback = SOURCES.AURORA) {
  return parseEntityId(id)?.source || fallback;
}

/** Extract the raw provider-specific id from a namespaced id. */
export function rawEntityId(id) {
  const parsed = parseEntityId(id);
  return parsed ? parsed.raw : id;
}

/** Generate a new app-native id (used for things we create locally). */
export function createAuroraId(type, title = '') {
  const suffix = slugify(title) || Math.random().toString(36).slice(2, 8);
  const stamp = Date.now().toString(36);
  return makeEntityId(SOURCES.AURORA, type, `${suffix}-${stamp}`);
}

/** Legacy alias — kept so existing callers using `createId(prefix, title)` keep working. */
export function createId(prefix, title = '') {
  const suffix = slugify(title) || Math.random().toString(36).slice(2, 8);
  return `${prefix}-${suffix}-${Date.now().toString(36)}`;
}

export function createSharePath(type, id) {
  if (!type || !id) return '';
  if (type === ENTITY_TYPES.PLAYLIST) return `/playlist/${id}`;
  if (type === ENTITY_TYPES.ALBUM) return `/album/${id}`;
  if (type === ENTITY_TYPES.ARTIST) return `/artist/${id}`;
  if (type === ENTITY_TYPES.TRACK) return `/track/${id}`;
  return '/';
}

export function createAppUrl(type, id) {
  const path = createSharePath(type, id);
  if (typeof window === 'undefined') return path;
  return `${window.location.origin}${path}`;
}

export function asArray(value) {
  return Array.isArray(value) ? value : [];
}

export function isEmptyExternalIds(map) {
  if (!map || typeof map !== 'object') return true;
  return Object.keys(map).length === 0;
}
