import { ENTITY_TYPES, SOURCES, makeEntityId, slugify } from '../../domain/entities.js';

const DB_NAME = 'aurora_native_content_v1';
const DB_VERSION = 1;
const STORES = {
  ARTISTS: 'artists',
  ALBUMS: 'albums',
  TRACKS: 'tracks',
  TRACK_AUDIO: 'trackAudio',
  ARTWORK: 'artwork',
};

const objectUrls = new Set();

function hasIndexedDb() {
  return typeof window !== 'undefined' && 'indexedDB' in window;
}

function createObjectUrl(blob) {
  if (!blob) return '';
  const url = URL.createObjectURL(blob);
  objectUrls.add(url);
  return url;
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => {
    objectUrls.forEach((url) => URL.revokeObjectURL(url));
    objectUrls.clear();
  });
}

function openDb() {
  if (!hasIndexedDb()) return Promise.resolve(null);

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.ARTISTS)) {
        db.createObjectStore(STORES.ARTISTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.ALBUMS)) {
        db.createObjectStore(STORES.ALBUMS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.TRACKS)) {
        db.createObjectStore(STORES.TRACKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.TRACK_AUDIO)) {
        db.createObjectStore(STORES.TRACK_AUDIO, { keyPath: 'trackId' });
      }
      if (!db.objectStoreNames.contains(STORES.ARTWORK)) {
        db.createObjectStore(STORES.ARTWORK, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Could not open local content storage.'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error || new Error('Local content storage transaction was aborted.'));
    tx.onerror = () => reject(tx.error || new Error('Local content storage failed.'));
  });
}

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Local content storage request failed.'));
  });
}

async function readAll(db, storeName) {
  if (!db) return [];
  const tx = db.transaction(storeName, 'readonly');
  return requestToPromise(tx.objectStore(storeName).getAll());
}

function normalizeKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}

function cleanText(value, fallback = '') {
  return String(value || fallback).trim();
}

function fileBaseName(file) {
  return String(file?.name || 'Untitled Track')
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function uniqueId(type, hint = '') {
  const raw =
    (typeof crypto !== 'undefined' && crypto.randomUUID)
      ? crypto.randomUUID()
      : `${slugify(hint) || type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  return makeEntityId(SOURCES.LOCAL, type, raw);
}

function splitArtists(value) {
  const names = String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
  return names.length ? names : ['Unknown Artist'];
}

function parseYear(value) {
  const year = Number.parseInt(value, 10);
  if (!Number.isInteger(year) || year < 1800 || year > 2200) return null;
  return year;
}

function parseTrackNumber(value, fallback) {
  const trackNumber = Number.parseInt(value, 10);
  if (!Number.isInteger(trackNumber) || trackNumber < 1) return fallback;
  return trackNumber;
}

function contentWarning(file) {
  if (!file) return 'Choose an audio file.';
  if (file.type?.startsWith('audio/')) return '';
  const name = file.name || '';
  if (/\.(mp3|m4a|aac|wav|ogg|oga|flac|webm)$/i.test(name)) return '';
  return 'Only audio files can be imported.';
}

function buildTrackWithMedia(track, audioByTrack, artworkById) {
  const audio = audioByTrack.get(track.id);
  const artwork = track.coverStorageKey ? artworkById.get(track.coverStorageKey) : null;
  const audioUrl = audio?.blob ? createObjectUrl(audio.blob) : track.audioUrl || '';
  return {
    ...track,
    audioUrl,
    previewUrl: audioUrl || track.previewUrl || track.audioUrl || '',
    coverUrl: artwork?.blob ? createObjectUrl(artwork.blob) : track.coverUrl || '',
    availableOffline: Boolean(audio?.blob),
  };
}

function buildAlbumWithMedia(album, artworkById, tracks) {
  const artwork = album.coverStorageKey ? artworkById.get(album.coverStorageKey) : null;
  const trackIds = tracks
    .filter((track) => track.albumId === album.id)
    .sort((a, b) => (a.trackNumber || 0) - (b.trackNumber || 0))
    .map((track) => track.id);
  return {
    ...album,
    coverUrl: artwork?.blob ? createObjectUrl(artwork.blob) : album.coverUrl || '',
    trackIds: album.trackIds?.length ? album.trackIds : trackIds,
  };
}

function buildArtistWithMedia(artist, artworkById) {
  const artwork = artist.coverStorageKey ? artworkById.get(artist.coverStorageKey) : null;
  return {
    ...artist,
    coverUrl: artwork?.blob ? createObjectUrl(artwork.blob) : artist.coverUrl || '',
  };
}

export const localContentRepository = {
  async loadCatalog() {
    const db = await openDb();
    if (!db) {
      return { artists: [], albums: [], tracks: [], playlists: [] };
    }

    const [artists, albums, tracks, audioRows, artworkRows] = await Promise.all([
      readAll(db, STORES.ARTISTS),
      readAll(db, STORES.ALBUMS),
      readAll(db, STORES.TRACKS),
      readAll(db, STORES.TRACK_AUDIO),
      readAll(db, STORES.ARTWORK),
    ]);

    const audioByTrack = new Map(audioRows.map((row) => [row.trackId, row]));
    const artworkById = new Map(artworkRows.map((row) => [row.id, row]));
    const tracksWithMedia = tracks.map((track) => buildTrackWithMedia(track, audioByTrack, artworkById));

    return {
      artists: artists.map((artist) => buildArtistWithMedia(artist, artworkById)),
      albums: albums.map((album) => buildAlbumWithMedia(album, artworkById, tracksWithMedia)),
      tracks: tracksWithMedia,
      playlists: [],
    };
  },

  async importAudioFiles(items = []) {
    const db = await openDb();
    if (!db) throw new Error('This browser does not support local music storage.');

    const validItems = items
      .map((item, index) => ({
        ...item,
        title: cleanText(item.title, fileBaseName(item.file)),
        artistName: cleanText(item.artistName, 'Unknown Artist'),
        albumTitle: cleanText(item.albumTitle),
        trackNumber: parseTrackNumber(item.trackNumber, index + 1),
        releaseYear: parseYear(item.releaseYear),
        durationMs: Math.max(0, Math.round(Number(item.durationMs) || 0)),
      }))
      .filter((item) => {
        const warning = contentWarning(item.file);
        if (warning) {
          item.error = warning;
          return false;
        }
        return true;
      });

    if (!validItems.length) {
      throw new Error('Choose at least one audio file to import.');
    }

    const [existingArtists, existingAlbums] = await Promise.all([
      readAll(db, STORES.ARTISTS),
      readAll(db, STORES.ALBUMS),
    ]);

    const artistsByName = new Map(existingArtists.map((artist) => [normalizeKey(artist.name), artist]));
    const albumsByKey = new Map(
      existingAlbums.map((album) => [
        `${normalizeKey(album.title)}::${(album.artistIds || []).map(normalizeKey).join(',')}`,
        album,
      ]),
    );

    const now = new Date().toISOString();
    const tx = db.transaction(
      [STORES.ARTISTS, STORES.ALBUMS, STORES.TRACKS, STORES.TRACK_AUDIO, STORES.ARTWORK],
      'readwrite',
    );
    const artistStore = tx.objectStore(STORES.ARTISTS);
    const albumStore = tx.objectStore(STORES.ALBUMS);
    const trackStore = tx.objectStore(STORES.TRACKS);
    const audioStore = tx.objectStore(STORES.TRACK_AUDIO);
    const artworkStore = tx.objectStore(STORES.ARTWORK);

    const importedTrackIds = [];

    validItems.forEach((item) => {
      const artistIds = splitArtists(item.artistName).map((name) => {
        const key = normalizeKey(name);
        const existing = artistsByName.get(key);
        if (existing) return existing.id;

        const artist = {
          id: uniqueId(ENTITY_TYPES.ARTIST, name),
          source: SOURCES.LOCAL,
          name,
          bio: '',
          genres: [],
          coverUrl: '',
          coverGradient: '',
          createdAt: now,
          updatedAt: now,
        };
        artistsByName.set(key, artist);
        artistStore.put(artist);
        return artist.id;
      });

      let albumId = '';
      let albumCoverStorageKey = '';
      if (item.albumTitle) {
        const albumKey = `${normalizeKey(item.albumTitle)}::${artistIds.map(normalizeKey).join(',')}`;
        let album = albumsByKey.get(albumKey);
        if (!album) {
          album = {
            id: uniqueId(ENTITY_TYPES.ALBUM, item.albumTitle),
            source: SOURCES.LOCAL,
            title: item.albumTitle,
            artistIds,
            releaseYear: item.releaseYear,
            coverUrl: '',
            coverGradient: '',
            coverStorageKey: '',
            trackIds: [],
            createdAt: now,
            updatedAt: now,
          };
          albumsByKey.set(albumKey, album);
        }

        albumId = album.id;
        if (item.coverFile && !album.coverStorageKey) {
          album.coverStorageKey = `artwork:${album.id}`;
          artworkStore.put({
            id: album.coverStorageKey,
            blob: item.coverFile,
            mimeType: item.coverFile.type || 'image/jpeg',
            updatedAt: now,
          });
        }
        albumCoverStorageKey = album.coverStorageKey || '';
        album.updatedAt = now;
        albumStore.put(album);
      }

      const trackId = uniqueId(ENTITY_TYPES.TRACK, item.title);
      const trackCoverStorageKey = albumCoverStorageKey || (item.coverFile ? `artwork:${trackId}` : '');
      if (item.coverFile && trackCoverStorageKey && trackCoverStorageKey !== albumCoverStorageKey) {
        artworkStore.put({
          id: trackCoverStorageKey,
          blob: item.coverFile,
          mimeType: item.coverFile.type || 'image/jpeg',
          updatedAt: now,
        });
      }

      const track = {
        id: trackId,
        source: SOURCES.LOCAL,
        title: item.title,
        artistIds,
        albumId,
        durationMs: item.durationMs,
        audioUrl: '',
        previewUrl: '',
        coverUrl: '',
        coverGradient: '',
        coverStorageKey: trackCoverStorageKey,
        fileName: item.file.name,
        fileSize: item.file.size,
        fileType: item.file.type,
        trackNumber: item.trackNumber,
        mood: '',
        explicit: false,
        availableOffline: true,
        importedAt: now,
        createdAt: now,
        updatedAt: now,
      };

      trackStore.put(track);
      audioStore.put({
        trackId,
        blob: item.file,
        mimeType: item.file.type || 'audio/mpeg',
        fileName: item.file.name,
        size: item.file.size,
        importedAt: now,
      });
      importedTrackIds.push(trackId);

      if (albumId) {
        const album = [...albumsByKey.values()].find((candidate) => candidate.id === albumId);
        if (album && !Array.isArray(album.trackIds)) album.trackIds = [];
        if (album && !album.trackIds.includes(trackId)) {
          album.trackIds = [...album.trackIds, trackId];
          album.updatedAt = now;
          albumStore.put(album);
        }
      }
    });

    await txDone(tx);
    return {
      importedTrackIds,
      importedCount: importedTrackIds.length,
    };
  },
};

export function suggestTitleFromFile(file) {
  return fileBaseName(file);
}
