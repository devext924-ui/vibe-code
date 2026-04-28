import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useFeaturedPlaylists } from '../hooks/useFeaturedPlaylists.js';
import PlaylistGrid from '../components/PlaylistGrid.jsx';
import SongList from '../components/SongList.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import CreatePlaylistModal from '../components/CreatePlaylistModal.jsx';
import { PlusIcon, RefreshIcon, UploadIcon } from '../components/Icons.jsx';

function formatTime(d) {
  if (!d) return '';
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function greeting() {
  const h = new Date().getHours();
  if (h < 5) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

export default function Home() {
  const { data, loading, error, lastUpdated, refresh } = useFeaturedPlaylists();
  const [showCreate, setShowCreate] = useState(false);

  if (loading && !data) return <LoadingSpinner />;
  if (error) return <ErrorMessage error={error} onRetry={refresh} />;
  if (!data) return <EmptyState />;

  const { featuredPlaylists, newAlbums, userPlaylists, topTracks, ownedTracks = [] } = data;
  const hasAny = featuredPlaylists.length || newAlbums.length || userPlaylists.length || topTracks.length || ownedTracks.length;

  return (
    <div className="page-stack home-page">
      <section className="page-intro home-intro">
        <div>
          <p className="page-kicker">Your room</p>
          <h1 className="page-title">{greeting()}</h1>
          <div className="page-meta">
            {lastUpdated && <span>Updated {formatTime(lastUpdated)}</span>}
          </div>
        </div>
        <div className="page-actions">
          <button className="btn btn--ghost btn--small" onClick={refresh}>
            <RefreshIcon /> Refresh
          </button>
        </div>
      </section>

      <div className="quick-actions" aria-label="Quick actions">
        <button className="btn btn--primary" onClick={() => setShowCreate(true)}>
          <PlusIcon /> Create Playlist
        </button>
        <Link className="btn btn--ghost" to="/import">
          <UploadIcon /> Import Music
        </Link>
      </div>

      {featuredPlaylists.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Featured Playlists</h2>
          </div>
          <PlaylistGrid items={featuredPlaylists} type="playlist" />
        </section>
      )}

      {newAlbums.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">New Albums</h2>
          </div>
          <PlaylistGrid items={newAlbums} type="album" />
        </section>
      )}

      {userPlaylists.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Your Playlists</h2>
          </div>
          <PlaylistGrid items={userPlaylists} type="playlist" />
        </section>
      )}

      {topTracks.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Your Top Tracks</h2>
          </div>
          <SongList tracks={topTracks} />
        </section>
      )}

      {ownedTracks.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Local Tracks</h2>
          </div>
          <SongList tracks={ownedTracks} />
        </section>
      )}

      {!hasAny && (
        <EmptyState
          title="Nothing to show yet"
          message="Import music from this device, then search, play, and build playlists."
        />
      )}

      {showCreate && <CreatePlaylistModal onClose={() => setShowCreate(false)} />}
    </div>
  );
}
