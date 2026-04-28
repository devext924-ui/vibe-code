import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext.jsx';
import { library } from '../services/library.js';
import { copyText } from '../utils/share.js';
import { coverStyle } from '../utils/covers.js';
import AddToPlaylistModal from './AddToPlaylistModal.jsx';
import { HeartIcon, LinkIcon, PlayIcon, PlusIcon, QueueIcon, CloseIcon } from './Icons.jsx';

function formatDuration(ms) {
  if (!ms) return '-';
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function trackFromItem(item) {
  return item?.track || item;
}

export default function SongList({
  tracks,
  showAlbum = true,
  loading = false,
  error = null,
  onRetry,
  emptyTitle = 'No tracks to show',
  emptyMessage,
  playlistId,
  onRemoveTrack,
  showAddToPlaylist = true,
  onTrackClick,
}) {
  const { currentTrack, playTrack, addToQueue } = usePlayer();
  const navigate = useNavigate();
  const [busyIds, setBusyIds] = useState(new Set());
  const [message, setMessage] = useState('');
  const [playlistTrack, setPlaylistTrack] = useState(null);

  const rows = useMemo(() => (tracks || [])
    .map((item) => ({ track: trackFromItem(item) }))
    .filter(({ track }) => track?.id), [tracks]);
  const playableTracks = useMemo(
    () => rows.map(({ track }) => track).filter((t) => t?.audioUrl),
    [rows]
  );

  const withBusy = async (id, fn) => {
    setBusyIds((prev) => new Set(prev).add(id));
    try {
      await fn();
    } finally {
      setBusyIds((prev) => {
        const next = new Set(prev);
        next.delete(id);
        return next;
      });
    }
  };

  const flash = (text) => {
    setMessage(text);
    window.setTimeout(() => setMessage(''), 1800);
  };

  const toggleSaved = (track) => withBusy(track.id, async () => {
    const saved = library.toggleTrackSaved(track);
    flash(saved ? 'Saved track' : 'Removed from saved tracks');
  });

  const queueTrack = async (track) => {
    if (!track.audioUrl) {
      flash('This track has no playable audio in Aurora');
      return;
    }
    await addToQueue(track);
    flash('Added to queue');
  };

  const copyTrack = async (track) => {
    const copied = await copyText(track.shareUrl);
    if (copied) flash('Track link copied');
  };

  const removeTrack = (track, index) => withBusy(`${track.id}:${index}`, async () => {
    onRemoveTrack?.(track, index);
  });

  if (loading && !rows.length) {
    return (
      <div className="song-list-wrap">
        <div className="song-list-shell song-list-shell--loading" aria-busy="true" aria-live="polite">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="song-list__skeleton-row">
              <span className="song-list__skeleton song-list__skeleton--index" />
              <span className="song-list__skeleton song-list__skeleton--thumb" />
              <span className="song-list__skeleton song-list__skeleton--title" />
              <span className="song-list__skeleton song-list__skeleton--meta" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (error && !rows.length) {
    return (
      <div className="state error">
        <div className="state__mark state__mark--error" aria-hidden="true" />
        <div className="state__title">Could not load tracks</div>
        <div className="state__message">{error?.message || 'Aurora could not load this track list.'}</div>
        {onRetry && (
          <button className="btn btn--primary state__action" type="button" onClick={onRetry}>
            Try again
          </button>
        )}
      </div>
    );
  }

  if (!rows.length) {
    return (
      <div className="state state--compact">
        <div className="state__title">{emptyTitle}</div>
        {emptyMessage && <div className="state__message">{emptyMessage}</div>}
      </div>
    );
  }

  return (
    <div className="song-list-wrap">
      {message && <div className="inline-toast">{message}</div>}
      <div className="song-list-shell">
        <table className="song-list">
          <thead>
            <tr>
              <th>#</th>
              <th>Title</th>
              {showAlbum && <th>Album</th>}
              <th>Actions</th>
              <th>Duration</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ track }, i) => {
              const isCurrent = currentTrack?.id === track.id;
              const saved = library.isTrackSaved(track.id);
              const busy = busyIds.has(track.id) || busyIds.has(`${track.id}:${i}`);
              const playableIndex = playableTracks.findIndex((item) => item.id === track.id);

              const play = (e) => {
                if (e) e.stopPropagation();
                if (track.audioUrl) {
                  return playTrack(track, {
                    tracks: playableTracks.length ? playableTracks : [track],
                    index: Math.max(0, playableIndex),
                  });
                }
                flash('This track has no playable audio in Aurora');
                return Promise.resolve(null);
              };

              const handleRowClick = () => {
                if (onTrackClick) {
                  onTrackClick(track);
                } else {
                  navigate(`/track/${track.id}`);
                }
              };

              const rowLabel = onTrackClick
                ? `View details for ${track.title}`
                : `View details for ${track.title}`;

              return (
                <tr
                  key={`${track.id}-${i}`}
                  className={isCurrent ? 'song-list__row song-list__row--active' : 'song-list__row'}
                  onClick={handleRowClick}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleRowClick();
                    }
                  }}
                  tabIndex={0}
                  aria-label={rowLabel}
                >
                  <td>
                    <span className="song-list__index">{i + 1}</span>
                    <span className="song-list__row-play" aria-hidden="true" onClick={play}><PlayIcon size={13} /></span>
                  </td>
                  <td>
                    <div className="song-list__track">
                      <div className="song-list__track-img" style={coverStyle(track)} />
                      <div className="song-list__track-copy">
                        <div className="song-list__track-title">{track.title}</div>
                        <div className="song-list__track-artist">
                          {track.artists?.map((a) => a.name).join(', ')}
                          {track.availableOffline && <span className="song-list__badge">Local</span>}
                        </div>
                      </div>
                    </div>
                  </td>
                  {showAlbum && <td>{track.album?.title || '-'}</td>}
                  <td>
                    <div className="song-list__actions" onClick={(e) => e.stopPropagation()}>
                      <button
                        className={'icon-action' + (saved ? ' icon-action--active' : '')}
                        type="button"
                        onClick={() => toggleSaved(track)}
                        disabled={busy}
                        aria-label={saved ? 'Remove from saved tracks' : 'Save track'}
                        title={saved ? 'Remove from saved tracks' : 'Save track'}
                      >
                        <HeartIcon filled={saved} />
                      </button>
                      <button
                          className="icon-action"
                          type="button"
                          onClick={() => queueTrack(track)}
                          disabled={!track.audioUrl}
                          aria-label="Add to queue"
                          title={track.audioUrl ? 'Add to queue' : 'No playable audio'}
                      >
                        <QueueIcon />
                      </button>
                      {showAddToPlaylist && (
                        <button
                          className="icon-action"
                          type="button"
                          onClick={() => setPlaylistTrack(track)}
                          aria-label="Add to playlist"
                          title="Add to playlist"
                        >
                          <PlusIcon />
                        </button>
                      )}
                      {playlistId && onRemoveTrack && (
                        <button
                          className="icon-action"
                          type="button"
                          onClick={() => removeTrack(track, i)}
                          disabled={busy}
                          aria-label="Remove from playlist"
                          title="Remove from playlist"
                        >
                          <CloseIcon />
                        </button>
                      )}
                      <button
                        className="icon-action"
                        type="button"
                        onClick={() => copyTrack(track)}
                        aria-label="Copy track link"
                        title="Copy track link"
                      >
                        <LinkIcon />
                      </button>
                    </div>
                  </td>
                  <td>{formatDuration(track.durationMs)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {playlistTrack && (
        <AddToPlaylistModal
          track={playlistTrack}
          onClose={() => setPlaylistTrack(null)}
          onAdded={(result) => flash(result.message)}
        />
      )}
    </div>
  );
}
