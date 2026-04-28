import {
  seedPreferences,
  seedUsers,
} from '../data/seedCatalog.js';
import {
  ENTITY_TYPES,
  SOURCES,
  asArray,
  createAppUrl,
  createId,
  entitySource,
} from '../domain/music.js';
import { searchAppCatalog } from './search.js';
import { localContentRepository } from './repositories/localContentRepository.js';
import { supabaseMusicRepository } from './repositories/supabaseMusicRepository.js';
import { isSupabaseConfigured } from './supabase/client.js';

const STORAGE_KEY = 'aurora_user_state_v2';
const LEGACY_STORAGE_KEY = 'aurora_user_state_v1';
const listeners = new Set();

let catalog = normalizeCatalog({
  users: seedUsers,
  artists: [],
  albums: [],
  tracks: [],
  playlists: [],
});

let artistsById = new Map();
let albumsById = new Map();
let tracksById = new Map();
let usersById = new Map();

let backendStatus = {
  provider: isSupabaseConfigured ? 'supabase' : 'local',
  ready: !isSupabaseConfigured,
  loading: false,
  error: null,
  canWriteUserData: false,
  profileId: null,
};
let initializePromise = null;

const initialUserState = {
  currentUserId: 'user-local',
  savedTrackIds: [],
  savedAlbumIds: [],
  savedPlaylistIds: [],
  recentTrackIds: [],
  trackCache: [],
  customPlaylists: [],
  preferences: seedPreferences,
};

function safeParse(value) {
  try {
    return value ? JSON.parse(value) : null;
  } catch {
    return null;
  }
}

function cleanText(value, fallback = '') {
  return String(value || fallback).trim();
}

function compactUnique(values) {
  return [...new Set(values.filter(Boolean).map((value) => String(value)))];
}

function extractTrackId(value) {
  if (!value) return null;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value.track_id || value.trackId || value.track?.id || value.id || null;
}

function extractArtistId(value) {
  if (!value) return null;
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  return value.artist_id || value.artistId || value.artist?.id || value.id || null;
}

function extractTrackReference(item) {
  if (!item) return null;
  if (typeof item === 'string' || typeof item === 'number') return item;
  return item.track || item.track_id || item.trackId || item;
}

function getTrackReferences(source) {
  const candidates = [
    source?.trackIds,
    source?.track_ids,
    source?.tracks?.items,
    source?.tracks,
    source?.items,
    source?.playlist_items,
  ];

  for (const candidate of candidates) {
    if (Array.isArray(candidate) && candidate.length) {
      return candidate.map(extractTrackReference).filter(Boolean);
    }
  }
  return [];
}

function getTrackIds(source) {
  return compactUnique(getTrackReferences(source).map(extractTrackId));
}

function getTrackIdsInOrder(source) {
  return getTrackReferences(source)
    .map(extractTrackId)
    .filter(Boolean)
    .map((value) => String(value));
}

function getArtistIds(source) {
  const candidates = [
    source?.artistIds,
    source?.artist_ids,
    source?.artists,
    source?.album_artists,
    source?.track_artists,
  ];
  return compactUnique(candidates.flatMap((candidate) => {
    if (!Array.isArray(candidate)) return [];
    return candidate.map((item) => extractArtistId(item.artist || item));
  }));
}

function normalizeUserRecord(user) {
  return {
    ...user,
    id: String(user.id),
    displayName: user.displayName || user.display_name || user.name || 'Aurora Listener',
    avatarUrl: user.avatarUrl || user.avatar_url,
    avatarGradient: user.avatarGradient || user.avatar_gradient,
  };
}

function mergeExternalIds(record) {
  const ids = { ...(record?.external_ids || record?.externalIds || {}) };
  if (record?.spotifyId && !ids.spotify) ids.spotify = record.spotifyId;
  return ids;
}

function mergeExternalUrls(record) {
  const urls = { ...(record?.external_urls || record?.externalUrls || {}) };
  if (record?.spotifyUrl && !urls.spotify) urls.spotify = record.spotifyUrl;
  return urls;
}

function normalizeArtistRecord(artist) {
  return {
    ...artist,
    id: String(artist.id),
    source: artist.source || entitySource(artist.id),
    name: artist.name || 'Untitled Artist',
    bio: artist.bio || '',
    genres: asArray(artist.genres),
    coverUrl: artist.coverUrl || artist.cover_url,
    coverGradient: artist.coverGradient || artist.cover_gradient,
    externalIds: mergeExternalIds(artist),
    externalUrls: mergeExternalUrls(artist),
  };
}

function normalizeAlbumRecord(album) {
  return {
    ...album,
    id: String(album.id),
    source: album.source || entitySource(album.id),
    title: album.title || album.name || 'Untitled Album',
    artistIds: getArtistIds(album),
    artists: asArray(album.artists).map((artist) =>
      typeof artist === 'string' ? { id: artist, name: artist } : normalizeArtistRecord(artist)
    ),
    releaseYear: album.releaseYear || album.release_year,
    coverUrl: album.coverUrl || album.cover_url || album.images?.[0]?.url,
    coverGradient: album.coverGradient || album.cover_gradient,
    trackIds: getTrackIds(album),
    externalIds: mergeExternalIds(album),
    externalUrls: mergeExternalUrls(album),
  };
}

function normalizeTrackRecord(track) {
  const raw = track?.track || track;
  if (!raw) return null;

  return {
    ...raw,
    id: String(raw.id || raw.track_id || raw.trackId || ''),
    source: raw.source || entitySource(raw.id),
    externalIds: mergeExternalIds(raw),
    externalUrls: mergeExternalUrls(raw),
    title: cleanText(raw.title || raw.name, 'Untitled Track'),
    artistIds: getArtistIds(raw),
    artists: asArray(raw.artists).map((artist) =>
      typeof artist === 'string' ? { id: artist, name: artist } : normalizeArtistRecord(artist)
    ),
    albumId: raw.albumId || raw.album_id || raw.album?.id || '',
    album: raw.album ? normalizeAlbumRecord(raw.album) : undefined,
    durationMs: raw.durationMs ?? raw.duration_ms ?? 0,
    audioUrl: raw.audioUrl || raw.audio_url || raw.preview_url || '',
    previewUrl: raw.previewUrl || raw.preview_url || raw.audioUrl || raw.audio_url || '',
    coverUrl: raw.coverUrl || raw.cover_url || raw.album?.images?.[0]?.url || '',
    coverGradient: raw.coverGradient || raw.cover_gradient,
    explicit: Boolean(raw.explicit),
    popularity: raw.popularity || 0,
    isPlayable: raw.isPlayable ?? raw.is_playable,
    mood: raw.mood || '',
    lyricsProviderId: raw.lyricsProviderId || raw.lyrics_provider_id,
    trackNumber: raw.trackNumber || raw.track_number,
  };
}

function normalizePlaylistRecord(playlist) {
  const tracks = asArray(playlist.tracks)
    .map((track) => normalizeTrackRecord(track))
    .filter(Boolean);

  return {
    ...playlist,
    id: String(playlist.id),
    source: playlist.source || entitySource(playlist.id),
    externalIds: mergeExternalIds(playlist),
    externalUrls: mergeExternalUrls(playlist),
    title: playlist.title || playlist.name || 'Untitled Playlist',
    description: playlist.description || '',
    ownerUserId: playlist.ownerUserId || playlist.owner_profile_id || playlist.owner?.id || playlist.owner?.displayName || 'user-local',
    visibility: playlist.visibility || (playlist.public ? 'public' : 'private'),
    coverUrl: playlist.coverUrl || playlist.cover_url || playlist.images?.[0]?.url,
    coverGradient: playlist.coverGradient || playlist.cover_gradient,
    tracks,
    trackIds: getTrackIdsInOrder(playlist),
    createdAt: playlist.createdAt || playlist.created_at,
    updatedAt: playlist.updatedAt || playlist.updated_at,
  };
}

function normalizeCatalog(nextCatalog) {
  return {
    users: asArray(nextCatalog.users).map(normalizeUserRecord),
    artists: asArray(nextCatalog.artists).map(normalizeArtistRecord),
    albums: asArray(nextCatalog.albums).map(normalizeAlbumRecord),
    tracks: asArray(nextCatalog.tracks).map(normalizeTrackRecord).filter((track) => track?.id),
    playlists: asArray(nextCatalog.playlists).map(normalizePlaylistRecord),
  };
}

function migrateLegacyState(legacy) {
  if (!legacy) return null;
  return {
    customPlaylists: asArray(legacy.customPlaylists).map(normalizePlaylistRecord),
    trackCache: asArray(legacy.trackCache).map(normalizeTrackRecord).filter(Boolean),
    preferences: legacy.preferences || {},
  };
}

function loadState() {
  const stored = safeParse(localStorage.getItem(STORAGE_KEY));
  const migrated = stored ? null : migrateLegacyState(safeParse(localStorage.getItem(LEGACY_STORAGE_KEY)));
  const source = stored || migrated || {};

  return {
    ...initialUserState,
    ...source,
    savedTrackIds: source?.savedTrackIds || initialUserState.savedTrackIds,
    savedAlbumIds: source?.savedAlbumIds || initialUserState.savedAlbumIds,
    savedPlaylistIds: source?.savedPlaylistIds || initialUserState.savedPlaylistIds,
    recentTrackIds: source?.recentTrackIds || initialUserState.recentTrackIds,
    trackCache: (source?.trackCache || initialUserState.trackCache).map(normalizeTrackRecord).filter(Boolean),
    customPlaylists: (source?.customPlaylists || initialUserState.customPlaylists).map(normalizePlaylistRecord),
    preferences: { ...initialUserState.preferences, ...(source?.preferences || {}) },
  };
}

let userState = loadState();

function rebuildIndexes() {
  artistsById = new Map(catalog.artists.map((artist) => [artist.id, artist]));
  albumsById = new Map(catalog.albums.map((album) => [album.id, album]));
  tracksById = new Map(catalog.tracks.map((track) => [track.id, track]));
  usersById = new Map(catalog.users.map((user) => [user.id, user]));
}

rebuildIndexes();

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(userState));
}

function notify() {
  listeners.forEach((listener) => listener(getSnapshot()));
}

function emit() {
  saveState();
  notify();
}

function setState(updater) {
  userState = updater(userState);
  emit();
}

function mergeUserState(remoteState) {
  if (!remoteState) return userState;

  return {
    ...userState,
    currentUserId: remoteState.currentUserId || userState.currentUserId,
    savedTrackIds: remoteState.savedTrackIds ?? userState.savedTrackIds,
    savedAlbumIds: remoteState.savedAlbumIds ?? userState.savedAlbumIds,
    savedPlaylistIds: remoteState.savedPlaylistIds ?? userState.savedPlaylistIds,
    recentTrackIds: remoteState.recentTrackIds ?? userState.recentTrackIds,
    trackCache: userState.trackCache || [],
    customPlaylists: userState.customPlaylists || [],
    preferences: {
      ...userState.preferences,
      ...(remoteState.preferences || {}),
    },
  };
}

function mergeById(primary = [], secondary = []) {
  return [...new Map([
    ...asArray(primary).map((item) => [item.id, item]),
    ...asArray(secondary).map((item) => [item.id, item]),
  ].filter(([id]) => id)).values()];
}

function mergeCatalogContent(nextCatalog = {}) {
  catalog = normalizeCatalog({
    users: mergeById(catalog.users, nextCatalog.users),
    artists: mergeById(catalog.artists, nextCatalog.artists),
    albums: mergeById(catalog.albums, nextCatalog.albums),
    tracks: mergeById(catalog.tracks, nextCatalog.tracks),
    playlists: mergeById(catalog.playlists, nextCatalog.playlists),
  });
  rebuildIndexes();
}

function applyBootstrap(bootstrap) {
  if (!bootstrap) return;

  mergeCatalogContent({
    users: bootstrap.users,
    artists: bootstrap.artists,
    albums: bootstrap.albums,
    tracks: bootstrap.tracks,
    playlists: bootstrap.playlists,
  });
  userState = mergeUserState(bootstrap.userState);
  backendStatus = {
    ...backendStatus,
    ...(bootstrap.backend || {}),
    provider: bootstrap.provider || bootstrap.backend?.provider || 'supabase',
    ready: true,
    loading: false,
    error: null,
  };
}

function reportBackendError(error) {
  backendStatus = {
    ...backendStatus,
    loading: false,
    error: error?.message || 'Aurora could not sync this change yet.',
  };
  notify();
}

function persistRemote(action) {
  if (backendStatus.provider !== 'supabase' || !isSupabaseConfigured) return;
  action().catch(reportBackendError);
}

function getTrackCacheMap(state = userState) {
  return new Map(asArray(state.trackCache).map(normalizeTrackRecord).filter(Boolean).map((track) => [track.id, track]));
}

function mergeTrackCache(state, tracks) {
  const nextTracks = asArray(tracks).map(normalizeTrackRecord).filter((track) => track?.id);
  if (!nextTracks.length) return state;

  const byId = getTrackCacheMap(state);
  nextTracks.forEach((track) => byId.set(track.id, track));
  return {
    ...state,
    trackCache: [...byId.values()].slice(-500),
  };
}

function normalizeTrackInput(trackOrId) {
  if (!trackOrId) return null;
  if (typeof trackOrId === 'string' || typeof trackOrId === 'number') {
    return getTrack(String(trackOrId));
  }
  return hydrateTrackRecord(trackOrId);
}

function getPlaylistSource(id) {
  return getAllPlaylistsRaw().find((playlist) => playlist.id === id);
}

/** Only Aurora-native (or un-sourced, ie local draft) playlists are writable. */
function isWritablePlaylist(playlist) {
  const src = playlist?.source || entitySource(playlist?.id, SOURCES.AURORA);
  return src === SOURCES.AURORA || src === SOURCES.LOCAL;
}

/** Only Aurora-native entity ids should be persisted to Supabase. */
function isAuroraId(id) {
  return entitySource(id, SOURCES.AURORA) === SOURCES.AURORA;
}

function canSyncPlaylist(playlist) {
  return Boolean(playlist) && asArray(playlist.trackIds).every(isAuroraId);
}

function persistPlaylistRemote(playlist, action) {
  if (!canSyncPlaylist(playlist)) return;
  persistRemote(action);
}

function upsertCustomPlaylist(state, playlist) {
  const normalized = normalizePlaylistRecord(playlist);
  const rest = state.customPlaylists.filter((item) => item.id !== normalized.id);
  return [normalized, ...rest];
}

function getAllPlaylistsRaw() {
  return [...new Map([
    ...catalog.playlists,
    ...userState.customPlaylists.map(normalizePlaylistRecord),
  ].map((playlist) => [playlist.id, playlist])).values()];
}

function getUser(id = userState.currentUserId) {
  const user = usersById.get(id) || catalog.users[0] || seedUsers[0];
  return {
    ...user,
    type: ENTITY_TYPES.USER,
  };
}

function hydrateArtist(id) {
  const artist = artistsById.get(id);
  if (!artist) return null;
  return {
    ...artist,
    type: ENTITY_TYPES.ARTIST,
    shareUrl: createAppUrl(ENTITY_TYPES.ARTIST, artist.id),
  };
}

function hydrateAlbum(album) {
  if (!album) return null;
  const normalized = normalizeAlbumRecord(album);
  const artists = asArray(normalized.artistIds).map(hydrateArtist).filter(Boolean);
  return {
    ...normalized,
    type: ENTITY_TYPES.ALBUM,
    artists,
    artistNames: artists.map((artist) => artist.name).join(', '),
    tracks: asArray(normalized.trackIds).map(getTrack).filter(Boolean),
    shareUrl: createAppUrl(ENTITY_TYPES.ALBUM, normalized.id),
  };
}

function getAlbum(id) {
  return hydrateAlbum(albumsById.get(id));
}

function hydrateTrackRecord(track) {
  const normalized = normalizeTrackRecord(track);
  if (!normalized?.id) return null;
  const artists = asArray(normalized.artistIds)
    .map(hydrateArtist)
    .filter(Boolean);
  const embeddedArtists = asArray(normalized.artists || track?.artists)
    .map((artist) => (typeof artist === 'string' ? { id: artist, name: artist } : normalizeArtistRecord(artist)))
    .filter((artist) => artist?.name);
  const nextArtists = artists.length ? artists : embeddedArtists;
  const album = hydrateAlbumLite(albumsById.get(normalized.albumId) || normalized.album);
  const artistNames = nextArtists.map((artist) => artist.name).join(', ');
  return {
    ...normalized,
    type: ENTITY_TYPES.TRACK,
    artists: nextArtists,
    artistNames,
    album,
    albumTitle: album?.title || normalized.album?.title || normalized.album?.name || '',
    coverUrl: album?.coverUrl || normalized.coverUrl || '',
    coverGradient: normalized.coverGradient || album?.coverGradient,
    durationMs: normalized.durationMs,
    shareUrl: normalized.shareUrl || createAppUrl(ENTITY_TYPES.TRACK, normalized.id),
  };
}

function getTrack(id) {
  const track = tracksById.get(id) || getTrackCacheMap().get(id);
  if (!track) return null;
  return hydrateTrackRecord(track);
}

function getTrackFromReference(reference) {
  const id = extractTrackId(reference);
  const existing = id ? getTrack(id) : null;
  if (existing) return existing;
  return hydrateTrackRecord(reference);
}

function hydrateAlbumLite(album) {
  if (!album) return null;
  const normalized = normalizeAlbumRecord(album);
  const artists = asArray(normalized.artistIds).map((id) => artistsById.get(id)).filter(Boolean);
  const embeddedArtists = asArray(normalized.artists || album?.artists)
    .map((artist) => (typeof artist === 'string' ? { id: artist, name: artist } : normalizeArtistRecord(artist)))
    .filter((artist) => artist?.name);
  const nextArtists = artists.length ? artists : embeddedArtists;
  return {
    ...normalized,
    type: ENTITY_TYPES.ALBUM,
    artists: nextArtists,
    artistNames: nextArtists.map((artist) => artist.name).join(', '),
    shareUrl: normalized.shareUrl || createAppUrl(ENTITY_TYPES.ALBUM, normalized.id),
  };
}

function hydratePlaylist(playlist) {
  if (!playlist) return null;
  const normalized = normalizePlaylistRecord(playlist);
  const trackReferences = getTrackReferences(playlist).length ? getTrackReferences(playlist) : normalized.trackIds;
  const tracks = trackReferences.map(getTrackFromReference).filter(Boolean);
  const unresolvedCount = Math.max(0, normalized.trackIds.length - tracks.length);
  const owner = getUser(normalized.ownerUserId);
  const coverUrl = normalized.coverUrl || tracks.find((track) => track.coverUrl)?.coverUrl || '';
  return {
    ...normalized,
    type: ENTITY_TYPES.PLAYLIST,
    owner,
    tracks,
    coverUrl,
    trackCount: tracks.length + unresolvedCount,
    unresolvedTrackCount: unresolvedCount,
    shareUrl: normalized.shareUrl || createAppUrl(ENTITY_TYPES.PLAYLIST, normalized.id),
  };
}

function getPlaylist(id) {
  return hydratePlaylist(getAllPlaylistsRaw().find((playlist) => playlist.id === id));
}

/*
 * Keep compatibility shims above this point. Older saved playlists may still
 * contain embedded item objects; the app normalizes them once at the library
 * boundary and the UI only receives Aurora entities.
 */

function uniqueById(items) {
  return [...new Map(items.filter(Boolean).map((item) => [item.id, item])).values()];
}

async function refreshLocalCatalog({ notifyListeners = false } = {}) {
  const localCatalog = await localContentRepository.loadCatalog();
  mergeCatalogContent(localCatalog);
  if (notifyListeners) notify();
  return localCatalog;
}

function getAllHydratedTracks() {
  return catalog.tracks.map((track) => getTrack(track.id)).filter(Boolean);
}

function getAllHydratedAlbums() {
  return catalog.albums.map(hydrateAlbum).filter(Boolean);
}

function getAllHydratedArtists() {
  return catalog.artists.map((artist) => hydrateArtist(artist.id)).filter(Boolean);
}

async function initialize() {
  if (initializePromise) return initializePromise;

  backendStatus = {
    ...backendStatus,
    provider: isSupabaseConfigured ? 'supabase' : 'local',
    ready: false,
    loading: true,
    error: null,
  };

  initializePromise = refreshLocalCatalog()
    .then(() => {
      if (!isSupabaseConfigured) {
        backendStatus = {
          provider: 'local',
          ready: true,
          loading: false,
          error: null,
          canWriteUserData: false,
          profileId: null,
        };
        emit();
        return null;
      }
      return supabaseMusicRepository.loadBootstrap();
    })
    .then((bootstrap) => {
      if (bootstrap) applyBootstrap(bootstrap);
      emit();
      return getSnapshot();
    })
    .catch((error) => {
      backendStatus = {
        provider: 'local',
        ready: true,
        loading: false,
        error: error?.message || 'Aurora is using local-only content right now.',
        canWriteUserData: false,
        profileId: null,
      };
      notify();
      return getSnapshot();
    });

  notify();
  return initializePromise;
}

export const library = {
  initialize,

  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  getSnapshot,

  getBackendStatus: () => backendStatus,

  getCurrentUser: () => getUser(),

  getHomeData() {
    const userPlaylists = this.getUserPlaylists();
    const topTracks = uniqueById([...this.getRecentlyPlayed(), ...this.getSavedTracks()]).slice(0, 8);
    const ownedTracks = this.getOwnedTracks().slice(0, 10);
    return {
      featuredPlaylists: [],
      newAlbums: [],
      userPlaylists,
      topTracks,
      ownedTracks,
    };
  },

  async search(query, options) {
    const q = cleanText(query).replace(/\s+/g, ' ');
    if (!q) return { tracks: [], albums: [], artists: [], playlists: [] };
    return searchAppCatalog({
      query: q,
      tracks: getAllHydratedTracks(),
      albums: getAllHydratedAlbums(),
      artists: getAllHydratedArtists(),
      playlists: getAllPlaylistsRaw().map(hydratePlaylist),
      limit: options?.limit,
    });
  },

  getPlaylist,
  getAlbum,
  getArtist(id) {
    const artist = hydrateArtist(id);
    if (!artist) return null;
    const albums = catalog.albums
      .filter((album) => album.artistIds.includes(id))
      .map(hydrateAlbum);
    const topTracks = catalog.tracks
      .filter((track) => track.artistIds.includes(id))
      .map((track) => getTrack(track.id));
    return { ...artist, albums, topTracks };
  },
  getTrack,

  getOwnedTracks() {
    return getAllHydratedTracks()
      .filter((track) => track.source === SOURCES.LOCAL || track.availableOffline || track.importedAt)
      .sort((a, b) => (Date.parse(b.importedAt || b.createdAt || 0) || 0) - (Date.parse(a.importedAt || a.createdAt || 0) || 0));
  },

  async importAudioFiles(items) {
    await initialize();
    const result = await localContentRepository.importAudioFiles(items);
    await refreshLocalCatalog({ notifyListeners: true });
    return {
      ...result,
      tracks: result.importedTrackIds.map(getTrack).filter(Boolean),
    };
  },

  getUserPlaylists() {
    return getAllPlaylistsRaw()
      .filter((playlist) => playlist.ownerUserId === userState.currentUserId || userState.savedPlaylistIds.includes(playlist.id))
      .map(hydratePlaylist);
  },

  getEditablePlaylists() {
    return getAllPlaylistsRaw()
      .filter(
        (playlist) =>
          playlist.ownerUserId === userState.currentUserId &&
          (playlist.source === SOURCES.AURORA || playlist.source === SOURCES.LOCAL),
      )
      .map(hydratePlaylist);
  },

  createPlaylist({ title, description = '', isPublic = false, coverUrl = '', coverGradient }) {
    const cleanTitle = cleanText(title);
    if (!cleanTitle) throw new Error('Playlist name is required.');
    const playlist = {
      id: `${SOURCES.LOCAL}:${ENTITY_TYPES.PLAYLIST}:${createId('playlist', cleanTitle)}`,
      source: SOURCES.LOCAL,
      title: cleanTitle,
      description: cleanText(description),
      ownerUserId: userState.currentUserId,
      visibility: isPublic ? 'public' : 'private',
      coverUrl,
      coverGradient: coverGradient || 'linear-gradient(135deg, #1f1f1f, #0b0b0b 70%, #102817)',
      trackIds: [],
      tracks: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setState((state) => ({
      ...state,
      customPlaylists: [playlist, ...state.customPlaylists],
      savedPlaylistIds: [playlist.id, ...state.savedPlaylistIds],
    }));
    persistPlaylistRemote(playlist, () => supabaseMusicRepository.createPlaylist(playlist));
    return hydratePlaylist(playlist);
  },

  updatePlaylist(id, patch = {}) {
    const source = getPlaylistSource(id);
    if (!source || !isWritablePlaylist(source)) throw new Error('Playlist not found.');

    const nextTitle = patch.title === undefined ? source.title : cleanText(patch.title);
    if (!nextTitle) throw new Error('Playlist name is required.');

    const nextPlaylist = normalizePlaylistRecord({
      ...source,
      title: nextTitle,
      description: patch.description === undefined ? source.description : cleanText(patch.description),
      visibility: patch.isPublic === undefined
        ? (patch.visibility || source.visibility)
        : (patch.isPublic ? 'public' : 'private'),
      coverUrl: patch.coverUrl === undefined ? source.coverUrl : patch.coverUrl,
      coverGradient: patch.coverGradient === undefined ? source.coverGradient : patch.coverGradient,
      updatedAt: new Date().toISOString(),
    });

    setState((state) => ({
      ...state,
      customPlaylists: upsertCustomPlaylist(state, nextPlaylist),
      savedPlaylistIds: state.savedPlaylistIds.includes(nextPlaylist.id)
        ? state.savedPlaylistIds
          : [nextPlaylist.id, ...state.savedPlaylistIds],
    }));

    persistPlaylistRemote(nextPlaylist, () => supabaseMusicRepository.updatePlaylist(nextPlaylist));
    return hydratePlaylist(nextPlaylist);
  },

  deletePlaylist(id) {
    const source = getPlaylistSource(id);
    if (!source || !isWritablePlaylist(source)) throw new Error('Playlist not found.');

    catalog = normalizeCatalog({
      ...catalog,
      playlists: catalog.playlists.filter((playlist) => playlist.id !== id),
    });
    rebuildIndexes();

    setState((state) => ({
      ...state,
      customPlaylists: state.customPlaylists.filter((playlist) => playlist.id !== id),
      savedPlaylistIds: state.savedPlaylistIds.filter((playlistId) => playlistId !== id),
    }));

    persistRemote(() => supabaseMusicRepository.deletePlaylist(id));
    return true;
  },

  addTrackToPlaylist(playlistId, track, { allowDuplicate = false } = {}) {
    const playlist = getPlaylistSource(playlistId);
    const normalizedTrack = normalizeTrackInput(track);
    if (!playlist || !isWritablePlaylist(playlist)) throw new Error('Playlist not found.');
    if (!normalizedTrack?.id) throw new Error('Track could not be added.');

    const currentTracks = getTrackReferences(playlist)
      .map(getTrackFromReference)
      .filter(Boolean);
    const duplicate = currentTracks.some((item) => item.id === normalizedTrack.id);
    const nextTracks = duplicate && !allowDuplicate ? currentTracks : [...currentTracks, normalizedTrack];
    const nextPlaylist = normalizePlaylistRecord({
      ...playlist,
      tracks: nextTracks,
      trackIds: nextTracks.map((item) => item.id),
      updatedAt: new Date().toISOString(),
    });

    setState((state) => {
      const withTracks = mergeTrackCache(state, [normalizedTrack]);
      return {
        ...withTracks,
        customPlaylists: upsertCustomPlaylist(withTracks, nextPlaylist),
        savedPlaylistIds: withTracks.savedPlaylistIds.includes(nextPlaylist.id)
          ? withTracks.savedPlaylistIds
        : [nextPlaylist.id, ...withTracks.savedPlaylistIds],
      };
    });

    persistPlaylistRemote(nextPlaylist, () => supabaseMusicRepository.updatePlaylist(nextPlaylist));
    return {
      playlist: hydratePlaylist(nextPlaylist),
      added: !duplicate || allowDuplicate,
      duplicate,
      allowedDuplicate: duplicate && allowDuplicate,
    };
  },

  removeTrackFromPlaylist(playlistId, trackId, { occurrenceIndex = null } = {}) {
    const playlist = getPlaylistSource(playlistId);
    if (!playlist || !isWritablePlaylist(playlist)) throw new Error('Playlist not found.');

    const currentTracks = getTrackReferences(playlist)
      .map(getTrackFromReference)
      .filter(Boolean);
    let removed = false;
    const nextTracks = currentTracks.filter((track, index) => {
      const sameTrack = track.id === trackId;
      const sameOccurrence = occurrenceIndex == null || index === occurrenceIndex;
      if (sameTrack && sameOccurrence && !removed) {
        removed = true;
        return false;
      }
      return true;
    });
    const nextPlaylist = normalizePlaylistRecord({
      ...playlist,
      tracks: nextTracks,
      trackIds: nextTracks.map((track) => track.id),
      updatedAt: new Date().toISOString(),
    });

    setState((state) => ({
      ...state,
      customPlaylists: upsertCustomPlaylist(state, nextPlaylist),
    }));

    persistPlaylistRemote(nextPlaylist, () => supabaseMusicRepository.updatePlaylist(nextPlaylist));
    return hydratePlaylist(nextPlaylist);
  },

  getSavedTracks() {
    return userState.savedTrackIds.map(getTrack).filter(Boolean);
  },

  isTrackSaved(id) {
    return userState.savedTrackIds.includes(id);
  },

  toggleTrackSaved(trackOrId) {
    const track = normalizeTrackInput(trackOrId);
    const id = extractTrackId(trackOrId) || track?.id;
    if (!id) return false;
    const saved = userState.savedTrackIds.includes(id);
    setState((state) => {
      const withTracks = track ? mergeTrackCache(state, [track]) : state;
      return {
        ...withTracks,
        savedTrackIds: saved
          ? withTracks.savedTrackIds.filter((trackId) => trackId !== id)
          : [id, ...withTracks.savedTrackIds],
      };
    });
    // Only Aurora-native tracks live in our Postgres. Browser-local uploads
    // and optional provider rows stay local unless an ingestion flow promotes them.
    if (isAuroraId(id)) {
      persistRemote(() => supabaseMusicRepository.setSavedTrack(id, !saved));
    }
    return !saved;
  },

  isAlbumSaved(id) {
    return userState.savedAlbumIds.includes(id);
  },

  toggleAlbumSaved(id) {
    const saved = userState.savedAlbumIds.includes(id);
    setState((state) => ({
      ...state,
      savedAlbumIds: saved
        ? state.savedAlbumIds.filter((albumId) => albumId !== id)
        : [id, ...state.savedAlbumIds],
    }));
    if (isAuroraId(id)) {
      persistRemote(() => supabaseMusicRepository.setSavedAlbum(id, !saved));
    }
    return !saved;
  },

  isPlaylistSaved(id) {
    return userState.savedPlaylistIds.includes(id);
  },

  togglePlaylistSaved(id) {
    const saved = userState.savedPlaylistIds.includes(id);
    setState((state) => ({
      ...state,
      savedPlaylistIds: saved
        ? state.savedPlaylistIds.filter((playlistId) => playlistId !== id)
        : [id, ...state.savedPlaylistIds],
    }));
    if (isAuroraId(id)) {
      persistRemote(() => supabaseMusicRepository.setSavedPlaylist(id, !saved));
    }
    return !saved;
  },

  getRecentlyPlayed() {
    return userState.recentTrackIds.map(getTrack).filter(Boolean);
  },

  recordPlayback(trackOrId) {
    const track = normalizeTrackInput(trackOrId);
    const trackId = extractTrackId(trackOrId) || track?.id;
    if (!trackId) return;
    setState((state) => {
      const withTracks = track ? mergeTrackCache(state, [track]) : state;
      return {
        ...withTracks,
        recentTrackIds: [trackId, ...withTracks.recentTrackIds.filter((id) => id !== trackId)].slice(0, 30),
      };
    });
    if (isAuroraId(trackId)) {
      persistRemote(() => supabaseMusicRepository.recordPlayback(trackId));
    }
  },

  getPreferences() {
    return userState.preferences;
  },

  updatePreferences(patch) {
    setState((state) => ({
      ...state,
      preferences: { ...state.preferences, ...patch },
    }));
    persistRemote(() => supabaseMusicRepository.updatePreferences(patch));
  },
};

export function getSnapshot() {
  return {
    user: getUser(),
    playlists: getAllPlaylistsRaw().map(hydratePlaylist),
    userPlaylists: getAllPlaylistsRaw()
      .filter((playlist) => playlist.ownerUserId === userState.currentUserId || userState.savedPlaylistIds.includes(playlist.id))
      .map(hydratePlaylist),
    ownedTracks: getAllHydratedTracks()
      .filter((track) => track.source === SOURCES.LOCAL || track.availableOffline || track.importedAt),
    savedTrackIds: userState.savedTrackIds,
    savedAlbumIds: userState.savedAlbumIds,
    savedPlaylistIds: userState.savedPlaylistIds,
    recentTrackIds: userState.recentTrackIds,
    preferences: userState.preferences,
    backend: backendStatus,
  };
}
