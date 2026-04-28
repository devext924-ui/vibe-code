/**
 * Content provider registry.
 *
 * A provider is anything that can satisfy the catalog interface:
 *   { name, configured, search, getTrack, getAlbum, getArtist,
 *     getArtistTopTracks, getArtistAlbums }
 *
 * The registry picks a primary (based on an entity's ID source) and can
 * optionally merge results from secondary providers on aggregate calls
 * like search. This is where new sources (Apple Music, YouTube, Audius,
 * a first-party ingestion pipeline, ...) plug in later.
 */

import { createAuroraProvider } from './aurora.js';
import { createSpotifyProvider } from './spotify.js';
import { SOURCES, parseEntityId } from './shared/ids.js';

export function createProviderRegistry(env = process.env) {
  const aurora = createAuroraProvider(env);
  const externalEnabled =
    String(env.AURORA_ENABLE_EXTERNAL_PROVIDERS || env.VITE_AURORA_ENABLE_EXTERNAL_PROVIDERS || '')
      .toLowerCase() === 'true';
  const spotify = externalEnabled ? createSpotifyProvider(env) : { name: SOURCES.SPOTIFY, configured: false };

  const providers = new Map([
    [SOURCES.AURORA, aurora],
    [SOURCES.SPOTIFY, spotify],
  ]);

  /** Get the provider that owns a specific entity id. Falls back to search order. */
  function providerForId(id) {
    const parsed = parseEntityId(id);
    const name = parsed?.source;
    const chosen = name ? providers.get(name) : null;
    if (chosen?.configured) return chosen;
    // Fall back to any configured provider in deterministic order.
    for (const provider of providers.values()) {
      if (provider.configured) return provider;
    }
    return null;
  }

  /** List providers currently available (configured) for aggregate fan-out. */
  function availableProviders() {
    return [...providers.values()].filter((p) => p.configured);
  }

  return {
    providers,
    providerForId,
    availableProviders,
  };
}
