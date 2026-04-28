import EmptyState from '../components/EmptyState.jsx';
import SongList from '../components/SongList.jsx';
import { library } from '../services/library.js';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';

export default function RecentlyPlayed() {
  useLibrarySnapshot();
  const tracks = library.getRecentlyPlayed();

  return (
    <div className="page-stack recent-page">
      <section className="page-intro">
        <div>
          <p className="page-kicker">History</p>
          <h1 className="page-title">Recently Played</h1>
          <div className="page-meta">{tracks.length} track{tracks.length === 1 ? '' : 's'}</div>
        </div>
      </section>

      {tracks.length ? (
        <SongList tracks={tracks} />
      ) : (
        <EmptyState title="No recent tracks" message="Play a track and it will appear here." />
      )}
    </div>
  );
}
