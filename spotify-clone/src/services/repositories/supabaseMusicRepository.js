import { seedPreferences } from '../../data/seedCatalog.js';
import {
  ensureSupabaseSession,
  isSupabaseConfigured,
  supabase,
} from '../supabase/client.js';

const PUBLIC_DEMO_HANDLE = 'local';
const DEFAULT_DEMO_STATE = {
  savedTrackIds: [],
  savedAlbumIds: [],
  savedPlaylistIds: [],
  recentTrackIds: [],
};
const RECENTLY_PLAYED_LIMIT = 30;

let activeProfile = null;

function throwIfError(result) {
  if (result.error) throw result.error;
  return result.data || [];
}

async function readTable(table, columns = '*', queryBuilder = null) {
  let query = supabase.from(table).select(columns);
  if (queryBuilder) query = queryBuilder(query);
  return throwIfError(await query);
}

function groupBy(items, key) {
  return items.reduce((groups, item) => {
    const id = item[key];
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(item);
    return groups;
  }, new Map());
}

function byPosition(a, b) {
  return (a.position ?? a.track_number ?? 0) - (b.position ?? b.track_number ?? 0);
}

function clampLimit(value, fallback = RECENTLY_PLAYED_LIMIT, max = 100) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) return fallback;
  return Math.min(parsed, max);
}

function mapProfile(row) {
  return {
    id: row.id,
    displayName: row.display_name,
    handle: row.handle,
    avatarUrl: row.avatar_url,
    avatarGradient: row.avatar_gradient,
  };
}

function mapArtist(row) {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    genres: row.genres || [],
    coverUrl: row.cover_url,
    coverGradient: row.cover_gradient,
  };
}

function mapAlbum(row, albumArtistsByAlbum, tracksByAlbum) {
  const artistIds = (albumArtistsByAlbum.get(row.id) || [])
    .sort(byPosition)
    .map((artist) => artist.artist_id);
  const mappedTrackIds = (tracksByAlbum.get(row.id) || [])
    .sort((a, b) => (a.track_number ?? 0) - (b.track_number ?? 0))
    .map((track) => track.id);

  return {
    id: row.id,
    title: row.title,
    artistIds,
    releaseYear: row.release_year,
    coverUrl: row.cover_url,
    coverGradient: row.cover_gradient,
    trackIds: mappedTrackIds,
  };
}

function mapTrack(row, trackArtistsByTrack) {
  const artistIds = (trackArtistsByTrack.get(row.id) || [])
    .sort(byPosition)
    .map((artist) => artist.artist_id);

  return {
    id: row.id,
    title: row.title,
    artistIds,
    albumId: row.album_id,
    durationMs: row.duration_ms,
    audioUrl: row.audio_url,
    coverUrl: row.cover_url,
    coverGradient: row.cover_gradient,
    mood: row.mood,
    lyricsProviderId: row.lyrics_provider_id,
    trackNumber: row.track_number,
  };
}

function mapPlaylist(row, playlistItemsByPlaylist) {
  const mappedTrackIds = (playlistItemsByPlaylist.get(row.id) || [])
    .sort(byPosition)
    .map((item) => item.track_id);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    ownerUserId: row.owner_profile_id,
    visibility: row.visibility,
    coverUrl: row.cover_url,
    coverGradient: row.cover_gradient,
    trackIds: mappedTrackIds,
    createdAt: row.created_at,
  };
}

async function resolveProfile() {
  if (activeProfile) return activeProfile;

  const session = await ensureSupabaseSession();
  if (session?.user?.id) {
    const result = await supabase
      .from('profiles')
      .select('*')
      .eq('auth_user_id', session.user.id)
      .maybeSingle();

    if (result.error) throw result.error;
    if (result.data) {
      activeProfile = { ...result.data, canWriteUserData: true };
      return activeProfile;
    }

    const fallbackName =
      session.user.user_metadata?.display_name ||
      session.user.email?.split('@')[0] ||
      'Aurora Listener';
    const created = await supabase
      .from('profiles')
      .insert({
        auth_user_id: session.user.id,
        display_name: fallbackName,
        handle: `listener-${session.user.id.replaceAll('-', '').slice(0, 10)}`,
        avatar_gradient: 'linear-gradient(135deg, #1f1f1f, #0b0b0b 70%, #102817)',
      })
      .select('*')
      .single();

    if (created.error) throw created.error;
    activeProfile = { ...created.data, canWriteUserData: true };
    return activeProfile;
  }

  const result = await supabase
    .from('profiles')
    .select('*')
    .eq('handle', PUBLIC_DEMO_HANDLE)
    .maybeSingle();

  if (result.error) throw result.error;
  activeProfile = result.data ? { ...result.data, canWriteUserData: false } : null;
  return activeProfile;
}

async function readRemoteUserState(profile) {
  if (!profile) return null;

  if (!profile.canWriteUserData) {
    return {
      currentUserId: profile.id,
      ...DEFAULT_DEMO_STATE,
      customPlaylists: [],
      preferences: seedPreferences,
    };
  }

  const [
    savedTracks,
    savedAlbums,
    savedPlaylists,
    preferencesResult,
    recentlyPlayed,
  ] = await Promise.all([
    readTable('saved_tracks', 'track_id, created_at', (query) =>
      query.eq('profile_id', profile.id).order('created_at', { ascending: false })
    ),
    readTable('saved_albums', 'album_id, created_at', (query) =>
      query.eq('profile_id', profile.id).order('created_at', { ascending: false })
    ),
    readTable('saved_playlists', 'playlist_id, created_at', (query) =>
      query.eq('profile_id', profile.id).order('created_at', { ascending: false })
    ),
    supabase.from('app_preferences').select('*').eq('profile_id', profile.id).maybeSingle(),
    readTable('recently_played', 'track_id, played_at', (query) =>
      query
        .eq('profile_id', profile.id)
        .order('played_at', { ascending: false })
        .limit(clampLimit(RECENTLY_PLAYED_LIMIT))
    ),
  ]);

  if (preferencesResult.error) throw preferencesResult.error;

  return {
    currentUserId: profile.id,
    savedTrackIds: savedTracks.map((item) => item.track_id),
    savedAlbumIds: savedAlbums.map((item) => item.album_id),
    savedPlaylistIds: savedPlaylists.map((item) => item.playlist_id),
    recentTrackIds: recentlyPlayed.map((item) => item.track_id),
    customPlaylists: [],
    preferences: {
      ...seedPreferences,
      volume: preferencesResult.data?.volume ?? seedPreferences.volume,
      shuffle: preferencesResult.data?.shuffle ?? seedPreferences.shuffle,
      repeatMode: preferencesResult.data?.repeat_mode ?? seedPreferences.repeatMode,
      theme: preferencesResult.data?.theme,
    },
  };
}

async function getWritableProfile() {
  if (!isSupabaseConfigured) return null;
  const profile = await resolveProfile();
  return profile?.canWriteUserData ? profile : null;
}

async function setSavedEntity(table, column, id, saved) {
  const profile = await getWritableProfile();
  if (!profile) return { skipped: true };

  if (saved) {
    const result = await supabase
      .from(table)
      .upsert({ profile_id: profile.id, [column]: id }, { onConflict: `profile_id,${column}` });
    if (result.error) throw result.error;
    return { skipped: false };
  }

  const result = await supabase
    .from(table)
    .delete()
    .eq('profile_id', profile.id)
    .eq(column, id);
  if (result.error) throw result.error;
  return { skipped: false };
}

async function replacePlaylistItems(playlist, profile) {
  const deleteResult = await supabase
    .from('playlist_items')
    .delete()
    .eq('playlist_id', playlist.id);
  if (deleteResult.error) throw deleteResult.error;

  if (!playlist.trackIds?.length) return;

  const items = playlist.trackIds.map((trackId, position) => ({
    playlist_id: playlist.id,
    track_id: trackId,
    position,
    added_by_profile_id: profile.id,
  }));
  const itemsResult = await supabase
    .from('playlist_items')
    .insert(items);
  if (itemsResult.error) throw itemsResult.error;
}

export const supabaseMusicRepository = {
  async loadBootstrap() {
    if (!isSupabaseConfigured) return null;

    const profile = await resolveProfile();
    const [
      profiles,
      artists,
      albums,
      albumArtists,
      tracks,
      trackArtists,
      playlists,
      playlistItems,
    ] = await Promise.all([
      readTable('profiles'),
      readTable('artists', '*', (query) => query.order('name')),
      readTable('albums', '*', (query) => query.order('created_at', { ascending: true })),
      readTable('album_artists', '*', (query) => query.order('position')),
      readTable('tracks', '*', (query) => query.order('track_number')),
      readTable('track_artists', '*', (query) => query.order('position')),
      readTable('playlists', '*', (query) => query.order('created_at', { ascending: false })),
      readTable('playlist_items', '*', (query) => query.order('position')),
    ]);

    const albumArtistsByAlbum = groupBy(albumArtists, 'album_id');
    const tracksByAlbum = groupBy(tracks, 'album_id');
    const trackArtistsByTrack = groupBy(trackArtists, 'track_id');
    const playlistItemsByPlaylist = groupBy(playlistItems, 'playlist_id');

    return {
      provider: 'supabase',
      users: profiles.map(mapProfile),
      artists: artists.map(mapArtist),
      albums: albums.map((album) => mapAlbum(album, albumArtistsByAlbum, tracksByAlbum)),
      tracks: tracks.map((track) => mapTrack(track, trackArtistsByTrack)),
      playlists: playlists.map((playlist) => mapPlaylist(playlist, playlistItemsByPlaylist)),
      userState: await readRemoteUserState(profile),
      backend: {
        provider: 'supabase',
        ready: true,
        profileId: profile?.id || null,
        canWriteUserData: Boolean(profile?.canWriteUserData),
      },
    };
  },

  async createPlaylist(playlist) {
    const profile = await getWritableProfile();
    if (!profile) return { skipped: true };

    const playlistResult = await supabase.from('playlists').upsert({
      id: playlist.id,
      title: playlist.title,
      description: playlist.description,
      owner_profile_id: profile.id,
      visibility: playlist.visibility,
      cover_url: playlist.coverUrl,
      cover_gradient: playlist.coverGradient,
    }, { onConflict: 'id' });

    if (playlistResult.error) throw playlistResult.error;

    await replacePlaylistItems(playlist, profile);

    return setSavedEntity('saved_playlists', 'playlist_id', playlist.id, true);
  },

  async updatePlaylist(playlist) {
    const profile = await getWritableProfile();
    if (!profile) return { skipped: true };

    const playlistResult = await supabase
      .from('playlists')
      .update({
        title: playlist.title,
        description: playlist.description,
        visibility: playlist.visibility,
        cover_url: playlist.coverUrl,
        cover_gradient: playlist.coverGradient,
      })
      .eq('id', playlist.id)
      .eq('owner_profile_id', profile.id);
    if (playlistResult.error) throw playlistResult.error;

    await replacePlaylistItems(playlist, profile);
    return { skipped: false };
  },

  async deletePlaylist(playlistId) {
    const profile = await getWritableProfile();
    if (!profile) return { skipped: true };

    await setSavedEntity('saved_playlists', 'playlist_id', playlistId, false);
    const result = await supabase
      .from('playlists')
      .delete()
      .eq('id', playlistId)
      .eq('owner_profile_id', profile.id);
    if (result.error) throw result.error;
    return { skipped: false };
  },

  setSavedTrack(trackId, saved) {
    return setSavedEntity('saved_tracks', 'track_id', trackId, saved);
  },

  setSavedAlbum(albumId, saved) {
    return setSavedEntity('saved_albums', 'album_id', albumId, saved);
  },

  setSavedPlaylist(playlistId, saved) {
    return setSavedEntity('saved_playlists', 'playlist_id', playlistId, saved);
  },

  async recordPlayback(trackId) {
    const profile = await getWritableProfile();
    if (!profile || !trackId) return { skipped: true };

    const result = await supabase
      .from('recently_played')
      .insert({ profile_id: profile.id, track_id: trackId });
    if (result.error) throw result.error;
    return { skipped: false };
  },

  async updatePreferences(patch) {
    const profile = await getWritableProfile();
    if (!profile) return { skipped: true };

    const payload = { profile_id: profile.id };
    if (Object.prototype.hasOwnProperty.call(patch, 'volume')) payload.volume = patch.volume;
    if (Object.prototype.hasOwnProperty.call(patch, 'shuffle')) payload.shuffle = patch.shuffle;
    if (Object.prototype.hasOwnProperty.call(patch, 'repeatMode')) payload.repeat_mode = patch.repeatMode;
    if (Object.prototype.hasOwnProperty.call(patch, 'theme')) payload.theme = patch.theme;

    const result = await supabase
      .from('app_preferences')
      .upsert(payload, { onConflict: 'profile_id' });
    if (result.error) throw result.error;
    return { skipped: false };
  },
};
