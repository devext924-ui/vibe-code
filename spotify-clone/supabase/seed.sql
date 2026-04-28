insert into public.profiles (id, display_name, handle, avatar_gradient)
values (
  '00000000-0000-4000-8000-000000000001',
  'Local Listener',
  'local',
  'linear-gradient(135deg, #26d763, #68d7ca)'
)
on conflict (id) do update set
  display_name = excluded.display_name,
  handle = excluded.handle,
  avatar_gradient = excluded.avatar_gradient;

insert into public.artists (id, name, bio, genres, cover_gradient)
values
  ('artist-nyra', 'Nyra Vale', 'Textural electronic pop with glassy percussion and warm late-night vocals.', array['electronic', 'alt pop', 'night drive'], 'linear-gradient(135deg, #4fd1c5, #102a43 55%, #090a0f)'),
  ('artist-orbit', 'The Low Orbit', 'Instrumental grooves built from analog bass, dusty drums, and patient synth lines.', array['instrumental', 'downtempo', 'groove'], 'linear-gradient(135deg, #d6bcfa, #2d1b69 52%, #08060f)'),
  ('artist-luma', 'Luma Reef', 'Sunlit indie soul with bright guitars, roomy percussion, and loose harmonies.', array['indie soul', 'sunset', 'guitar pop'], 'linear-gradient(135deg, #f6e05e, #38a169 48%, #07140d)'),
  ('artist-echo', 'Echo District', 'Cinematic ambient sketches for focus, reading, and slow mornings.', array['ambient', 'cinematic', 'focus'], 'linear-gradient(135deg, #90cdf4, #2c5282 48%, #05070a)')
on conflict (id) do update set
  name = excluded.name,
  bio = excluded.bio,
  genres = excluded.genres,
  cover_gradient = excluded.cover_gradient;

insert into public.albums (id, title, release_year, cover_gradient)
values
  ('album-afterglow', 'Afterglow Systems', 2026, 'linear-gradient(135deg, #26d763, #68d7ca 42%, #0a100b)'),
  ('album-orbit', 'Small Hours', 2025, 'linear-gradient(135deg, #9f7aea, #2b6cb0 46%, #090714)'),
  ('album-reef', 'Saltline', 2024, 'linear-gradient(135deg, #fbd38d, #48bb78 46%, #07120a)'),
  ('album-district', 'Blueprints for Quiet', 2026, 'linear-gradient(135deg, #bee3f8, #4299e1 42%, #06101f)')
on conflict (id) do update set
  title = excluded.title,
  release_year = excluded.release_year,
  cover_gradient = excluded.cover_gradient;

insert into public.album_artists (album_id, artist_id, position)
values
  ('album-afterglow', 'artist-nyra', 0),
  ('album-orbit', 'artist-orbit', 0),
  ('album-reef', 'artist-luma', 0),
  ('album-district', 'artist-echo', 0)
on conflict (album_id, artist_id) do update set position = excluded.position;

insert into public.tracks (id, title, album_id, track_number, duration_ms, audio_url, mood)
values
  ('track-glass-runner', 'Glass Runner', 'album-afterglow', 1, 348000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3', 'sleek'),
  ('track-neon-window', 'Neon Window', 'album-afterglow', 2, 305000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3', 'bright'),
  ('track-soft-static', 'Soft Static', 'album-afterglow', 3, 412000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3', 'hazy'),
  ('track-basement-moon', 'Basement Moon', 'album-orbit', 1, 352000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3', 'deep'),
  ('track-paper-satellites', 'Paper Satellites', 'album-orbit', 2, 284000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-5.mp3', 'groove'),
  ('track-cassette-weather', 'Cassette Weather', 'album-orbit', 3, 324000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-6.mp3', 'warm'),
  ('track-june-current', 'June Current', 'album-reef', 1, 297000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-7.mp3', 'sunny'),
  ('track-green-room', 'Green Room', 'album-reef', 2, 246000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3', 'loose'),
  ('track-porchlight', 'Porchlight', 'album-reef', 3, 338000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-9.mp3', 'soft'),
  ('track-civic-dawn', 'Civic Dawn', 'album-district', 1, 365000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3', 'calm'),
  ('track-slow-map', 'Slow Map', 'album-district', 2, 413000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-11.mp3', 'focus'),
  ('track-room-tone', 'Room Tone', 'album-district', 3, 391000, 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-12.mp3', 'quiet')
on conflict (id) do update set
  title = excluded.title,
  album_id = excluded.album_id,
  track_number = excluded.track_number,
  duration_ms = excluded.duration_ms,
  audio_url = excluded.audio_url,
  mood = excluded.mood;

insert into public.track_artists (track_id, artist_id, position)
values
  ('track-glass-runner', 'artist-nyra', 0),
  ('track-neon-window', 'artist-nyra', 0),
  ('track-soft-static', 'artist-nyra', 0),
  ('track-soft-static', 'artist-echo', 1),
  ('track-basement-moon', 'artist-orbit', 0),
  ('track-paper-satellites', 'artist-orbit', 0),
  ('track-cassette-weather', 'artist-orbit', 0),
  ('track-cassette-weather', 'artist-luma', 1),
  ('track-june-current', 'artist-luma', 0),
  ('track-green-room', 'artist-luma', 0),
  ('track-porchlight', 'artist-luma', 0),
  ('track-porchlight', 'artist-echo', 1),
  ('track-civic-dawn', 'artist-echo', 0),
  ('track-slow-map', 'artist-echo', 0),
  ('track-room-tone', 'artist-echo', 0),
  ('track-room-tone', 'artist-nyra', 1)
on conflict (track_id, artist_id) do update set position = excluded.position;

insert into public.playlists (id, title, description, owner_profile_id, visibility, cover_gradient)
values
  ('playlist-night-drive', 'Night Drive', 'Polished late-night motion, clean synths, and a little skyline glow.', '00000000-0000-4000-8000-000000000001', 'public', 'linear-gradient(135deg, #26d763, #2b6cb0 45%, #05070a)'),
  ('playlist-sun-room', 'Sun Room', 'Warm guitar-forward tracks for the windows-open part of the day.', '00000000-0000-4000-8000-000000000001', 'public', 'linear-gradient(135deg, #f6e05e, #48bb78 52%, #07140d)'),
  ('playlist-focus-field', 'Focus Field', 'Unhurried instrumentals and soft texture for getting work done.', '00000000-0000-4000-8000-000000000001', 'public', 'linear-gradient(135deg, #90cdf4, #805ad5 48%, #05070a)')
on conflict (id) do update set
  title = excluded.title,
  description = excluded.description,
  owner_profile_id = excluded.owner_profile_id,
  visibility = excluded.visibility,
  cover_gradient = excluded.cover_gradient;

insert into public.playlist_items (playlist_id, track_id, position, added_by_profile_id)
values
  ('playlist-night-drive', 'track-glass-runner', 0, '00000000-0000-4000-8000-000000000001'),
  ('playlist-night-drive', 'track-basement-moon', 1, '00000000-0000-4000-8000-000000000001'),
  ('playlist-night-drive', 'track-neon-window', 2, '00000000-0000-4000-8000-000000000001'),
  ('playlist-night-drive', 'track-soft-static', 3, '00000000-0000-4000-8000-000000000001'),
  ('playlist-sun-room', 'track-june-current', 0, '00000000-0000-4000-8000-000000000001'),
  ('playlist-sun-room', 'track-green-room', 1, '00000000-0000-4000-8000-000000000001'),
  ('playlist-sun-room', 'track-cassette-weather', 2, '00000000-0000-4000-8000-000000000001'),
  ('playlist-sun-room', 'track-porchlight', 3, '00000000-0000-4000-8000-000000000001'),
  ('playlist-focus-field', 'track-civic-dawn', 0, '00000000-0000-4000-8000-000000000001'),
  ('playlist-focus-field', 'track-slow-map', 1, '00000000-0000-4000-8000-000000000001'),
  ('playlist-focus-field', 'track-room-tone', 2, '00000000-0000-4000-8000-000000000001'),
  ('playlist-focus-field', 'track-paper-satellites', 3, '00000000-0000-4000-8000-000000000001')
on conflict (playlist_id, position) do update set
  track_id = excluded.track_id,
  added_by_profile_id = excluded.added_by_profile_id;

insert into public.saved_tracks (profile_id, track_id)
values
  ('00000000-0000-4000-8000-000000000001', 'track-glass-runner'),
  ('00000000-0000-4000-8000-000000000001', 'track-june-current'),
  ('00000000-0000-4000-8000-000000000001', 'track-civic-dawn')
on conflict (profile_id, track_id) do nothing;

insert into public.saved_albums (profile_id, album_id)
values
  ('00000000-0000-4000-8000-000000000001', 'album-afterglow')
on conflict (profile_id, album_id) do nothing;

insert into public.saved_playlists (profile_id, playlist_id)
values
  ('00000000-0000-4000-8000-000000000001', 'playlist-night-drive'),
  ('00000000-0000-4000-8000-000000000001', 'playlist-focus-field')
on conflict (profile_id, playlist_id) do nothing;

insert into public.app_preferences (profile_id, volume, shuffle, repeat_mode)
values ('00000000-0000-4000-8000-000000000001', 0.7, false, 'off')
on conflict (profile_id) do update set
  volume = excluded.volume,
  shuffle = excluded.shuffle,
  repeat_mode = excluded.repeat_mode;

insert into public.recently_played (profile_id, track_id, played_at)
values
  ('00000000-0000-4000-8000-000000000001', 'track-room-tone', now() - interval '1 hour'),
  ('00000000-0000-4000-8000-000000000001', 'track-green-room', now() - interval '2 hours'),
  ('00000000-0000-4000-8000-000000000001', 'track-neon-window', now() - interval '3 hours');
