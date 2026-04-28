/**
 * Server-side mirror of `src/domain/entities.js` identifier helpers.
 * Duplicated (not imported) so the server tree can run under Node without
 * any React/browser deps pulled in transitively.
 */

export const ENTITY_TYPES = Object.freeze({
  USER: 'user',
  TRACK: 'track',
  PLAYLIST: 'playlist',
  ALBUM: 'album',
  ARTIST: 'artist',
});

export const SOURCES = Object.freeze({
  AURORA: 'aurora',
  SPOTIFY: 'spotify',
  LOCAL: 'local',
});

const ID_SEPARATOR = ':';

export function makeEntityId(source, type, raw) {
  if (!source || !type || raw == null || raw === '') return '';
  return `${source}${ID_SEPARATOR}${type}${ID_SEPARATOR}${raw}`;
}

export function parseEntityId(id) {
  if (!id || typeof id !== 'string') return null;
  const parts = id.split(ID_SEPARATOR);
  if (parts.length < 3) return null;
  const [source, type, ...rest] = parts;
  if (!source || !type || !rest.length) return null;
  return { source, type, raw: rest.join(ID_SEPARATOR) };
}

export function rawEntityId(id) {
  const parsed = parseEntityId(id);
  return parsed ? parsed.raw : id;
}
