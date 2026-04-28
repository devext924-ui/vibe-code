-- Aurora app-native catalog extensions.
--
-- Phase 2 migration that layers standalone-product primitives onto the
-- existing schema:
--   - Cross-provider linkage:  external_ids/external_urls on catalog tables
--   - Full-text search RPC:    `search_catalog(q, lim)` for the new
--                              /api/catalog search path
--   - Storage policies:        playlist covers bucket + per-owner writes
--   - Preferences extension:   theme accent + language/locale
--
-- These changes are strictly additive: the base schema from
-- 202604140001_initial_schema.sql is preserved.

-- ─── External id/url linkage ─────────────────────────────────────────
alter table public.artists
  add column if not exists external_ids jsonb not null default '{}'::jsonb,
  add column if not exists external_urls jsonb not null default '{}'::jsonb;

alter table public.albums
  add column if not exists external_ids jsonb not null default '{}'::jsonb,
  add column if not exists external_urls jsonb not null default '{}'::jsonb;

alter table public.tracks
  add column if not exists external_ids jsonb not null default '{}'::jsonb,
  add column if not exists external_urls jsonb not null default '{}'::jsonb,
  add column if not exists is_explicit boolean not null default false,
  add column if not exists popularity integer not null default 0;

alter table public.playlists
  add column if not exists external_ids jsonb not null default '{}'::jsonb,
  add column if not exists external_urls jsonb not null default '{}'::jsonb;

-- ─── Preferences extension ───────────────────────────────────────────
alter table public.app_preferences
  add column if not exists language text not null default 'en',
  add column if not exists accent text not null default 'aurora-green';

-- ─── Storage buckets & policies ──────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('playlist-covers', 'playlist-covers', true)
on conflict (id) do nothing;

-- Re-create the per-owner upload policy so users can only write into a
-- folder named after their profile id. The folder-first convention is
-- enforced here and mirrored by the frontend uploader.
drop policy if exists "Owners upload playlist covers" on storage.objects;
create policy "Owners upload playlist covers"
on storage.objects for insert
with check (
  bucket_id = 'playlist-covers'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.current_profile_id()::text
);

drop policy if exists "Owners update playlist covers" on storage.objects;
create policy "Owners update playlist covers"
on storage.objects for update
using (
  bucket_id = 'playlist-covers'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.current_profile_id()::text
);

drop policy if exists "Owners delete playlist covers" on storage.objects;
create policy "Owners delete playlist covers"
on storage.objects for delete
using (
  bucket_id = 'playlist-covers'
  and auth.uid() is not null
  and (storage.foldername(name))[1] = public.current_profile_id()::text
);

-- ─── Full-text search RPC ────────────────────────────────────────────
-- A single RPC that returns artists/albums/tracks/public playlists
-- matching a free-text query. Uses the existing trigram indexes for
-- ranking so this stays fast without materialized views.
create or replace function public.search_catalog(q text, lim integer default 10)
returns jsonb
language sql
stable
as $$
  with
    safe_q as (select coalesce(nullif(trim(q), ''), '') as query),
    tracks as (
      select jsonb_build_object(
        'id', t.id,
        'title', t.title,
        'album_id', t.album_id,
        'duration_ms', t.duration_ms,
        'audio_url', t.audio_url,
        'cover_url', t.cover_url,
        'cover_gradient', t.cover_gradient,
        'track_number', t.track_number,
        'mood', t.mood,
        'external_ids', t.external_ids,
        'external_urls', t.external_urls
      ) as row
      from public.tracks t, safe_q
      where safe_q.query <> '' and t.title ilike '%' || safe_q.query || '%'
      order by similarity(t.title, safe_q.query) desc nulls last
      limit lim
    ),
    artists as (
      select jsonb_build_object(
        'id', a.id,
        'name', a.name,
        'bio', a.bio,
        'genres', a.genres,
        'cover_url', a.cover_url,
        'cover_gradient', a.cover_gradient,
        'external_ids', a.external_ids,
        'external_urls', a.external_urls
      ) as row
      from public.artists a, safe_q
      where safe_q.query <> '' and a.name ilike '%' || safe_q.query || '%'
      order by similarity(a.name, safe_q.query) desc nulls last
      limit lim
    ),
    albums as (
      select jsonb_build_object(
        'id', al.id,
        'title', al.title,
        'release_year', al.release_year,
        'cover_url', al.cover_url,
        'cover_gradient', al.cover_gradient,
        'external_ids', al.external_ids,
        'external_urls', al.external_urls
      ) as row
      from public.albums al, safe_q
      where safe_q.query <> '' and al.title ilike '%' || safe_q.query || '%'
      order by similarity(al.title, safe_q.query) desc nulls last
      limit lim
    ),
    playlists as (
      select jsonb_build_object(
        'id', p.id,
        'title', p.title,
        'description', p.description,
        'visibility', p.visibility,
        'cover_url', p.cover_url,
        'cover_gradient', p.cover_gradient,
        'external_ids', p.external_ids,
        'external_urls', p.external_urls
      ) as row
      from public.playlists p, safe_q
      where safe_q.query <> ''
        and p.visibility = 'public'
        and p.title ilike '%' || safe_q.query || '%'
      order by similarity(p.title, safe_q.query) desc nulls last
      limit lim
    )
  select jsonb_build_object(
    'tracks', coalesce((select jsonb_agg(row) from tracks), '[]'::jsonb),
    'artists', coalesce((select jsonb_agg(row) from artists), '[]'::jsonb),
    'albums', coalesce((select jsonb_agg(row) from albums), '[]'::jsonb),
    'playlists', coalesce((select jsonb_agg(row) from playlists), '[]'::jsonb)
  );
$$;

grant execute on function public.search_catalog(text, integer) to anon, authenticated;
