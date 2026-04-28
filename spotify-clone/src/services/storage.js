/**
 * Media storage helpers backed by Supabase Storage.
 *
 * All uploads follow the `{profileId}/{filename}` folder convention that
 * RLS policies enforce (see migration 202604160001). This keeps cover
 * art ownership tied to the uploader and makes cleanup trivial.
 */

import { isSupabaseConfigured, supabase, ensureSupabaseSession } from './supabase/client.js';

const PLAYLIST_COVER_BUCKET = 'playlist-covers';

function sanitizeFileName(name) {
  return String(name || 'cover')
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export async function uploadPlaylistCover(file, { profileId } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Cover upload requires Supabase to be configured.');
  }
  const session = await ensureSupabaseSession();
  const owner = profileId || session?.user?.id;
  if (!owner) {
    throw new Error('Sign in before uploading a cover.');
  }
  if (!(file instanceof File) && !(file instanceof Blob)) {
    throw new Error('A file is required to upload a cover.');
  }

  const ext = (file.type?.split('/')[1] || 'jpg').replace(/[^a-z0-9]/g, '');
  const filename = `${Date.now()}-${sanitizeFileName(file.name || 'cover')}.${ext}`;
  const path = `${owner}/${filename}`;

  const upload = await supabase.storage
    .from(PLAYLIST_COVER_BUCKET)
    .upload(path, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || 'image/jpeg',
    });
  if (upload.error) throw upload.error;

  const { data } = supabase.storage
    .from(PLAYLIST_COVER_BUCKET)
    .getPublicUrl(path);
  return { path, publicUrl: data?.publicUrl || '' };
}

export function deletePlaylistCover(path) {
  if (!isSupabaseConfigured || !supabase || !path) return Promise.resolve();
  return supabase.storage.from(PLAYLIST_COVER_BUCKET).remove([path]);
}
