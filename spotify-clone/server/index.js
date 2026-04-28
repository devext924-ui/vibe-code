/**
 * Aurora catalog middleware.
 *
 * Exposes a provider-agnostic read API for the frontend:
 *   GET /search              — aggregate search across providers
 *   GET /tracks/:id          — namespaced entity id (e.g. aurora:track:...)
 *   GET /albums/:id
 *   GET /artists/:id
 *   GET /artists/:id/top-tracks
 *   GET /artists/:id/albums
 *   GET /status              — which providers are configured
 *
 * The middleware never leaks provider-specific fields (no raw provider
 * response shapes, no `external_urls`, etc.) — the providers themselves
 * emit Aurora-native entities.
 */

import { createProviderRegistry } from './providers/index.js';
import { parseEntityId, rawEntityId } from './providers/shared/ids.js';

const DEFAULT_TYPES = ['track', 'artist', 'album', 'playlist'];
const ALLOWED_TYPES = new Set(DEFAULT_TYPES);
const DEFAULT_SEARCH_LIMIT = 10;
const MAX_SEARCH_LIMIT = 50; // aggregate cap after merging providers

function json(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

function parseTypes(value) {
  const types = String(value || DEFAULT_TYPES.join(','))
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter((t) => ALLOWED_TYPES.has(t));
  return types.length ? [...new Set(types)] : DEFAULT_TYPES;
}

function clampLimit(value) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_SEARCH_LIMIT;
  return Math.min(MAX_SEARCH_LIMIT, parsed);
}

function matchRoute(pathname, pattern) {
  const patternParts = pattern.split('/');
  const pathParts = pathname.split('/');
  if (patternParts.length !== pathParts.length) return null;
  const params = {};
  for (let i = 0; i < patternParts.length; i++) {
    if (patternParts[i].startsWith(':')) {
      params[patternParts[i].slice(1)] = decodeURIComponent(pathParts[i]);
    } else if (patternParts[i] !== pathParts[i]) {
      return null;
    }
  }
  return { params };
}

/**
 * Merge search results from multiple providers. Aurora-native entities
 * always come first (home-grown content is promoted over external),
 * followed by other providers in registry order.
 */
function mergeSearchResults(results) {
  const merged = {
    tracks: [],
    artists: [],
    albums: [],
    playlists: [],
    totals: { tracks: 0, artists: 0, albums: 0, playlists: 0 },
  };
  const seen = {
    tracks: new Set(),
    artists: new Set(),
    albums: new Set(),
    playlists: new Set(),
  };
  for (const result of results) {
    for (const type of ['tracks', 'artists', 'albums', 'playlists']) {
      for (const item of result[type] || []) {
        if (!item?.id || seen[type].has(item.id)) continue;
        seen[type].add(item.id);
        merged[type].push(item);
      }
      merged.totals[type] += result.totals?.[type] || 0;
    }
  }
  return merged;
}

export function createCatalogMiddleware(env = process.env) {
  const registry = createProviderRegistry(env);

  async function handleSearch(req, res, requestUrl) {
    const query = String(requestUrl.searchParams.get('q') || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!query) {
      return json(res, 400, {
        error: { message: 'Type something to search.' },
      });
    }

    const types = parseTypes(requestUrl.searchParams.get('type'));
    const limit = clampLimit(requestUrl.searchParams.get('limit'));

    const providers = registry.availableProviders();
    if (!providers.length) {
      return json(res, 503, {
        error: {
          code: 'NO_PROVIDERS',
          message:
            'No app-native content provider is configured. Set VITE_SUPABASE_URL/ANON_KEY in .env or use local uploaded content in the browser.',
        },
      });
    }

    const results = await Promise.all(
      providers.map((provider) =>
        provider.search({ query, types, limit }).catch((err) => {
          console.warn(
            `[catalog] provider ${provider.name} search failed:`,
            err.message,
          );
          return {
            tracks: [],
            artists: [],
            albums: [],
            playlists: [],
            totals: { tracks: 0, artists: 0, albums: 0, playlists: 0 },
          };
        }),
      ),
    );

    const merged = mergeSearchResults(results);
    return json(res, 200, {
      query,
      limit,
      types,
      providers: providers.map((p) => p.name),
      ...merged,
    });
  }

  async function handleEntity(req, res, pathname) {
    // /tracks/:id, /albums/:id, /artists/:id
    const patterns = [
      { pattern: '/tracks/:id', kind: 'track', method: 'getTrack' },
      { pattern: '/albums/:id', kind: 'album', method: 'getAlbum' },
      { pattern: '/artists/:id', kind: 'artist', method: 'getArtist' },
      {
        pattern: '/artists/:id/top-tracks',
        kind: 'artist-top-tracks',
        method: 'getArtistTopTracks',
      },
      {
        pattern: '/artists/:id/albums',
        kind: 'artist-albums',
        method: 'getArtistAlbums',
      },
    ];

    for (const { pattern, kind, method } of patterns) {
      const matched = matchRoute(pathname, pattern);
      if (!matched) continue;

      const id = matched.params.id;
      const provider = registry.providerForId(id);
      if (!provider) {
        return json(res, 503, {
          error: {
            code: 'NO_PROVIDERS',
            message: 'No content providers are configured.',
          },
        });
      }
      const rawId = rawEntityId(id);
      const data = await provider[method](rawId);
      if (data == null) {
        return json(res, 404, {
          error: { code: 'NOT_FOUND', message: 'Entity not found.' },
        });
      }
      return json(res, 200, { kind, provider: provider.name, data });
    }

    return null;
  }

  return async function catalogMiddleware(req, res, next) {
    if (req.method !== 'GET') {
      if (next) return next();
      return json(res, 405, { error: { message: 'Method not allowed' } });
    }

    const requestUrl = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = requestUrl.pathname;

    try {
      if (pathname === '/status') {
        const providers = [...registry.providers.values()].map((p) => ({
          name: p.name,
          configured: p.configured,
        }));
        return json(res, 200, { providers });
      }
      if (pathname === '/search') return handleSearch(req, res, requestUrl);
      const handled = await handleEntity(req, res, pathname);
      if (handled !== null) return;

      if (next) return next();
      return json(res, 404, { error: { message: 'Not found' } });
    } catch (error) {
      return json(res, error.statusCode || 500, {
        error: {
          code: error.code || 'CATALOG_ERROR',
          message: error.message || 'Catalog request failed.',
        },
      });
    }
  };
}

// Backwards-compatible alias for the old plugin name used in vite.config.js
// during transition. New callers should import { createCatalogMiddleware }.
export { createCatalogMiddleware as createSpotifyApiMiddleware };
