import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { usePlaylist } from '../hooks/usePlaylist.js';
import { library } from '../services/library.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { SOURCES } from '../domain/entities.js';
import SongList from '../components/SongList.jsx';
import PlaylistEditModal from '../components/PlaylistEditModal.jsx';
import DetailHero from '../components/DetailHero.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ErrorMessage from '../components/ErrorMessage.jsx';
import EmptyState from '../components/EmptyState.jsx';
import ShareActions from '../components/ShareActions.jsx';
import { CloseIcon, HeartIcon, PlayIcon } from '../components/Icons.jsx';

export default function PlaylistDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { playlist, loading, error, reload } = usePlaylist(id);
  const { playContextTracks } = usePlayer();
  const [showEdit, setShowEdit] = useState(false);
  const [message, setMessage] = useState('');

  if (loading) return <LoadingSpinner label="Loading playlist..." />;
  if (error) return <ErrorMessage error={error} onRetry={reload} />;
  if (!playlist) return <EmptyState title="Playlist not found" message="This playlist is not in your Aurora library." />;

  const tracks = playlist.tracks || [];
  const trackCount = playlist.trackCount ?? tracks.length;
  const unresolvedCount = playlist.unresolvedTrackCount || 0;
  const trackResolutionError = !tracks.length && unresolvedCount
    ? new Error('Aurora found tracks on this playlist, but could not resolve their saved metadata.')
    : null;
  const saved = library.isPlaylistSaved(playlist.id);
  const playlistSource = playlist.source || SOURCES.AURORA;
  const isLocallyOwned = playlistSource === SOURCES.AURORA || playlistSource === SOURCES.LOCAL;
  const canEdit = playlist.ownerUserId === library.getCurrentUser().id && isLocallyOwned;
  const playableTracks = tracks.filter((track) => track.audioUrl);

  const flash = (text) => {
    setMessage(text);
    window.setTimeout(() => setMessage(''), 1800);
  };

  const removeTrack = (track, index) => {
    library.removeTrackFromPlaylist(playlist.id, track.id, { occurrenceIndex: index });
    flash(`Removed "${track.title}"`);
  };

  const deletePlaylist = () => {
    const ok = window.confirm(`Delete "${playlist.title}"? This removes the playlist from Aurora.`);
    if (!ok) return;
    library.deletePlaylist(playlist.id);
    navigate('/');
  };

  return (
    <div className="playlist-page">
      <DetailHero
        eyebrow="Playlist"
        title={playlist.title}
        description={playlist.description}
        item={playlist}
        meta={`${playlist.owner?.displayName} / ${trackCount} song${trackCount === 1 ? '' : 's'} / ${playlist.visibility}`}
      />

      <div className="playlist-actions">
        <button className="primary-play" onClick={() => playContextTracks(playableTracks, 0)} aria-label="Play" disabled={!playableTracks.length}>
          <PlayIcon size={20} />
        </button>
        <button className={'btn btn--ghost' + (saved ? ' btn--active' : '')} onClick={() => library.togglePlaylistSaved(playlist.id)}>
          <HeartIcon filled={saved} /> {saved ? 'Saved playlist' : 'Save playlist'}
        </button>
        {canEdit && (
          <button className="btn btn--ghost" type="button" onClick={() => setShowEdit(true)}>
            Edit details
          </button>
        )}
        {canEdit && (
          <button className="btn btn--ghost" type="button" onClick={deletePlaylist}>
            <CloseIcon /> Delete playlist
          </button>
        )}
        <ShareActions url={playlist.shareUrl} />
        {message && <span className="playlist-actions__msg">{message}</span>}
      </div>

      <SongList
        tracks={tracks}
        error={trackResolutionError}
        onRetry={reload}
        playlistId={canEdit ? playlist.id : undefined}
        onRemoveTrack={canEdit ? removeTrack : undefined}
        showAddToPlaylist={false}
        emptyTitle="This playlist is empty"
        emptyMessage="Search and add songs here."
      />
      {showEdit && (
        <PlaylistEditModal
          playlist={playlist}
          onClose={() => setShowEdit(false)}
          onSaved={() => flash('Playlist updated')}
        />
      )}
    </div>
  );
}
