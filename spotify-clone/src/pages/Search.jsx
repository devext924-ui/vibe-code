import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import SongList from '../components/SongList.jsx';
import PlaylistGrid from '../components/PlaylistGrid.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import { useSearch } from '../hooks/useSearch.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { PlayIcon } from '../components/Icons.jsx';
import { coverStyle } from '../utils/covers.js';

export default function SearchPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { playTrack } = usePlayer();
  const query = params.get('q') || '';
  const { results, loading, error, refresh } = useSearch(query);

  if (!query) {
    return (
      <div className="page-stack">
        <EmptyState title="Search" message="Find tracks, artists, albums, and playlists in your Aurora catalog." />
        <div className="quick-actions">
          <Link className="btn btn--primary" to="/import">Import Music</Link>
        </div>
      </div>
    );
  }
  if (loading && !results) return <LoadingSpinner label={`Searching "${query}"...`} />;
  if (error && !results) return <ErrorMessage error={error} onRetry={refresh} />;
  if (!results) return <EmptyState title="No search loaded" message="Try another search term." />;

  const nothing =
    !results.tracks?.length &&
    !results.albums?.length &&
    !results.artists?.length &&
    !results.playlists?.length;
  const resultCount =
    (results.tracks?.length || 0) +
    (results.albums?.length || 0) +
    (results.artists?.length || 0) +
    (results.playlists?.length || 0);
  const [topCandidate] = [
    ...(results.tracks || []).map((item) => ({ item, type: 'track' })),
    ...(results.artists || []).map((item) => ({ item, type: 'artist' })),
    ...(results.albums || []).map((item) => ({ item, type: 'album' })),
    ...(results.playlists || []).map((item) => ({ item, type: 'playlist' })),
  ].sort((a, b) => (b.item.matchScore || 0) - (a.item.matchScore || 0));
  const topResult = topCandidate?.item;
  const topType = topCandidate?.type || '';

  const openTop = () => {
    if (!topResult) return;
    if (topType === 'track') {
      navigate(`/track/${topResult.id}`);
      return;
    }
    if (topType === 'artist') navigate(`/artist/${topResult.id}`);
    if (topType === 'album') navigate(`/album/${topResult.id}`);
    if (topType === 'playlist') navigate(`/playlist/${topResult.id}`);
  };

  const onTrackClick = (track) => {
    navigate(`/track/${track.id}`);
  };

  return (
    <div className="page-stack search-page">
      <section className="page-intro">
        <div>
          <p className="page-kicker">Search</p>
          <h1 className="page-title">"{query}"</h1>
          <div className="page-meta">
            <span>{loading ? 'Searching...' : `${resultCount} result${resultCount === 1 ? '' : 's'}`}</span>
            {error && results && <span className="page-meta--warn"> &middot; Update failed, showing previous results</span>}
          </div>
        </div>
      </section>

      {topResult && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Best Match</h2>
          </div>
          <button className="result-feature" type="button" onClick={openTop}>
            <div className="result-feature__image" style={coverStyle(topResult)} />
            <span className="result-feature__copy">
              <span className="result-feature__type">{topType}</span>
              <span className="result-feature__title">{topResult.title || topResult.name}</span>
              <span className="result-feature__meta">
                {topType === 'track'
                  ? topResult.artists?.map((a) => a.name).join(', ')
                  : topType === 'artist'
                    ? topResult.genres?.slice(0, 2).join(', ') || 'Artist'
                    : topResult.description || topResult.artistNames}
              </span>
            </span>
            <span className="result-feature__play"><PlayIcon /></span>
          </button>
        </section>
      )}

      {results.tracks?.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Songs</h2>
          </div>
          <SongList tracks={results.tracks} onTrackClick={onTrackClick} />
        </section>
      )}
      {results.albums?.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Albums</h2>
          </div>
          <PlaylistGrid items={results.albums} type="album" />
        </section>
      )}
      {results.artists?.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Artists</h2>
          </div>
          <PlaylistGrid items={results.artists} type="artist" />
        </section>
      )}
      {results.playlists?.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Playlists</h2>
          </div>
          <PlaylistGrid items={results.playlists} type="playlist" />
        </section>
      )}
      {nothing && (
        <div className="page-stack">
          <EmptyState title="No results" message={`Nothing matched "${query}".`} />
          <div className="quick-actions">
            <Link className="btn btn--primary" to="/import">Import Music</Link>
          </div>
        </div>
      )}
    </div>
  );
}
