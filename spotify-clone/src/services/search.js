const SEARCH_LIMIT = 12;

function normalize(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function uniqueById(items) {
  return [...new Map(items.filter(Boolean).map((item) => [item.id, item])).values()];
}

function scoreText(value, query) {
  const text = normalize(value);
  if (!text || !query) return 0;
  if (text === query) return 120;
  if (text.startsWith(query)) return 96;
  if (text.split(' ').some((part) => part.startsWith(query))) return 78;
  if (text.includes(query)) return 58;

  const tokens = query.split(' ').filter(Boolean);
  if (!tokens.length) return 0;
  const matched = tokens.filter((token) => text.includes(token)).length;
  if (!matched) return 0;
  return Math.round((matched / tokens.length) * 44);
}

function rank(items, scorer, limit) {
  return uniqueById(items)
    .map((item) => ({ item, score: scorer(item) }))
    .filter(({ score }) => score > 0)
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      const aDate = Date.parse(a.item.updatedAt || a.item.createdAt || a.item.importedAt || 0) || 0;
      const bDate = Date.parse(b.item.updatedAt || b.item.createdAt || b.item.importedAt || 0) || 0;
      return bDate - aDate;
    })
    .slice(0, limit)
    .map(({ item, score }) => ({ ...item, matchScore: score }));
}

export function searchAppCatalog({
  query,
  tracks = [],
  albums = [],
  artists = [],
  playlists = [],
  limit = SEARCH_LIMIT,
}) {
  const q = normalize(query);
  if (!q) {
    return {
      query: '',
      tracks: [],
      albums: [],
      artists: [],
      playlists: [],
      totals: { tracks: 0, albums: 0, artists: 0, playlists: 0 },
    };
  }

  const boundedLimit = Math.max(1, Math.min(50, Number.parseInt(limit, 10) || SEARCH_LIMIT));

  const rankedTracks = rank(tracks, (track) => {
    const artistNames = track.artistNames || track.artists?.map((artist) => artist.name).join(', ');
    return Math.max(
      scoreText(track.title, q) + 20,
      scoreText(artistNames, q) + 8,
      scoreText(track.albumTitle || track.album?.title, q) + 6,
      scoreText(track.fileName, q),
      scoreText(track.mood, q),
    );
  }, boundedLimit);

  const rankedArtists = rank(artists, (artist) => Math.max(
    scoreText(artist.name, q) + 16,
    scoreText(artist.genres?.join(' '), q) + 4,
    scoreText(artist.bio, q),
  ), boundedLimit);

  const rankedAlbums = rank(albums, (album) => Math.max(
    scoreText(album.title, q) + 14,
    scoreText(album.artistNames || album.artists?.map((artist) => artist.name).join(', '), q) + 6,
    scoreText(album.releaseYear, q),
  ), boundedLimit);

  const rankedPlaylists = rank(playlists, (playlist) => Math.max(
    scoreText(playlist.title, q) + 12,
    scoreText(playlist.description, q) + 4,
    scoreText(playlist.tracks?.map((track) => `${track.title} ${track.artistNames}`).join(' '), q),
  ), boundedLimit);

  return {
    query,
    providers: ['aurora-native'],
    tracks: rankedTracks,
    artists: rankedArtists,
    albums: rankedAlbums,
    playlists: rankedPlaylists,
    totals: {
      tracks: rankedTracks.length,
      artists: rankedArtists.length,
      albums: rankedAlbums.length,
      playlists: rankedPlaylists.length,
    },
  };
}
