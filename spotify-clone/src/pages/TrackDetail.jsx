import { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ShareActions from '../components/ShareActions.jsx';
import DetailHero from '../components/DetailHero.jsx';
import { HeartIcon, PlayIcon, PlusIcon, QueueIcon } from '../components/Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { library } from '../services/library.js';
import { getCatalogTrack } from '../services/catalog.js';
import AddToPlaylistModal from '../components/AddToPlaylistModal.jsx';

function formatDuration(ms) {
  if (!ms) return '-';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function formatDurationLong(ms) {
  if (!ms) return '-';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m} min ${s} sec`;
}

function formatReleaseDate(dateStr) {
  if (!dateStr) return null;
  try {
    const parts = dateStr.split('-');
    if (parts.length === 1) return parts[0];
    const date = new Date(dateStr + 'T00:00:00');
    return date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
  } catch {
    return dateStr;
  }
}

export default function TrackDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { playTrack, addToQueue } = usePlayer();
  const [track, setTrack] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState('');
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        await library.initialize();
        const local = library.getTrack(id);
        if (local) {
          if (!cancelled) {
            setTrack(local);
            setLoading(false);
          }
          return;
        }

        const result = await getCatalogTrack(id, { signal: controller.signal });
        if (!cancelled) {
          setTrack(result);
          setLoading(false);
        }
      } catch (err) {
        if (err?.name === 'AbortError') return;
        if (!cancelled) {
          setError(err);
          setLoading(false);
        }
      }
    }

    load();
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [id]);

  const flash = (text) => {
    setMessage(text);
    setTimeout(() => setMessage(''), 2000);
  };

  if (loading) return <LoadingSpinner label="Loading track..." />;
  if (error) {
    return (
      <EmptyState
        title="Could not load track"
        message={error.message || 'Something went wrong.'}
      />
    );
  }
  if (!track) return <EmptyState title="Track not found" message="This track could not be found." />;

  const saved = library.isTrackSaved(track.id);
  const releaseDate = formatReleaseDate(track.album?.releaseDate || track.album?.releaseYear);

  const handlePlay = () => {
    if (track.audioUrl) {
      playTrack(track, { tracks: [track], index: 0 });
    } else {
      flash('This track has no playable audio in Aurora');
    }
  };

  const handleQueue = () => {
    if (!track.audioUrl) {
      flash('This track has no playable audio in Aurora');
      return;
    }
    addToQueue(track);
    flash('Added to queue');
  };

  const handleSave = () => {
    const nowSaved = library.toggleTrackSaved(track);
    flash(nowSaved ? 'Saved track' : 'Removed from saved tracks');
  };

  return (
    <div className="playlist-page track-detail">
      {message && <div className="inline-toast">{message}</div>}

      <DetailHero
        eyebrow="Track"
        title={track.title}
        item={track}
        meta={(
          <>
            {track.album?.title && (
              <Link className="track-detail__album-link" to={`/album/${track.album.id}`}>
                {track.album.title}
              </Link>
            )}
            {track.album?.releaseYear && <span> ({track.album.releaseYear})</span>}
            <span> / {formatDuration(track.durationMs)}</span>
            {track.explicit && <span className="track-detail__explicit">E</span>}
          </>
        )}
      >
        <div className="track-detail__artists">
          {track.artists?.map((artist, i) => (
            <span key={artist.id}>
              {i > 0 && ', '}
              <Link className="track-detail__artist-link" to={`/artist/${artist.id}`}>
                {artist.name}
              </Link>
            </span>
          ))}
        </div>
      </DetailHero>

      <div className="playlist-actions">
        <button
          className="primary-play"
          type="button"
          onClick={handlePlay}
          aria-label="Play"
          disabled={!track.audioUrl}
        >
          <PlayIcon size={20} />
        </button>
        <button
          className={'btn btn--ghost' + (saved ? ' btn--active' : '')}
          type="button"
          onClick={handleSave}
        >
          <HeartIcon filled={saved} /> {saved ? 'Saved' : 'Save'}
        </button>
        <button className="btn btn--ghost" type="button" onClick={handleQueue} disabled={!track.audioUrl}>
          <QueueIcon /> Queue
        </button>
        <button className="btn btn--ghost" type="button" onClick={() => setShowPlaylistModal(true)}>
          <PlusIcon /> Add to Playlist
        </button>
        <ShareActions url={track.shareUrl} />
      </div>

      <section className="track-detail__meta-section">
        <h2 className="section-title">Details</h2>
        <div className="track-detail__meta-grid">
          {track.album?.title && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Album</span>
              <span className="track-detail__meta-value">
                <Link to={`/album/${track.album.id}`}>{track.album.title}</Link>
              </span>
            </div>
          )}
          {track.artistNames && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Artist{track.artists?.length > 1 ? 's' : ''}</span>
              <span className="track-detail__meta-value">{track.artistNames}</span>
            </div>
          )}
          <div className="track-detail__meta-item">
            <span className="track-detail__meta-label">Duration</span>
            <span className="track-detail__meta-value">{formatDurationLong(track.durationMs)}</span>
          </div>
          {releaseDate && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Release Date</span>
              <span className="track-detail__meta-value">{releaseDate}</span>
            </div>
          )}
          {track.trackNumber > 0 && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Track Number</span>
              <span className="track-detail__meta-value">
                {track.trackNumber}{track.discNumber > 1 ? ` (Disc ${track.discNumber})` : ''}
              </span>
            </div>
          )}
          {track.popularity > 0 && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Popularity</span>
              <span className="track-detail__meta-value">
                <span className="track-detail__popularity">
                  <span
                    className="track-detail__popularity-bar"
                    style={{ width: `${track.popularity}%` }}
                  />
                </span>
                <span className="track-detail__popularity-num">{track.popularity}</span>
              </span>
            </div>
          )}
          {track.explicit && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Explicit</span>
              <span className="track-detail__meta-value">Yes</span>
            </div>
          )}
          {!track.audioUrl && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Audio</span>
              <span className="track-detail__meta-value track-detail__meta-value--muted">
                No playable audio stored for this track
              </span>
            </div>
          )}
          {track.availableOffline && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Availability</span>
              <span className="track-detail__meta-value">Stored on this device</span>
            </div>
          )}
          {track.fileName && (
            <div className="track-detail__meta-item">
              <span className="track-detail__meta-label">Source File</span>
              <span className="track-detail__meta-value">{track.fileName}</span>
            </div>
          )}
        </div>
      </section>

      {showPlaylistModal && (
        <AddToPlaylistModal
          track={track}
          onClose={() => setShowPlaylistModal(false)}
          onAdded={(result) => {
            flash(result.message);
            setShowPlaylistModal(false);
          }}
        />
      )}
    </div>
  );
}
