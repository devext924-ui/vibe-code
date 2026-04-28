import EmptyState from '../components/EmptyState.jsx';
import SongList from '../components/SongList.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { PlayIcon } from '../components/Icons.jsx';
import { library } from '../services/library.js';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';

export default function SavedTracks() {
  const { playContextTracks } = usePlayer();
  useLibrarySnapshot();
  const tracks = library.getSavedTracks();
  const playableTracks = tracks.filter((track) => track.audioUrl);

  return (
    <div className="page-stack library-page">
      <section className="page-intro">
        <div>
          <p className="page-kicker">Your Collection</p>
          <h1 className="page-title">Saved Tracks</h1>
          <div className="page-meta">{tracks.length} saved track{tracks.length === 1 ? '' : 's'}</div>
        </div>
        <div className="page-actions">
          <button className="btn btn--primary" type="button" onClick={() => playContextTracks(playableTracks, 0)} disabled={!playableTracks.length}>
            <PlayIcon /> Play
          </button>
        </div>
      </section>

      {tracks.length ? (
        <SongList tracks={tracks} />
      ) : (
        <EmptyState title="No saved tracks yet" message="Save tracks from search, playlists, albums, or recently played." />
      )}
    </div>
  );
}
