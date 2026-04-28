import { useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import { coverStyle } from '../utils/covers.js';
import { CloseIcon, RefreshIcon } from './Icons.jsx';

function QueueTrack({ track, current = false, onPlay }) {
  return (
    <button className={current ? 'queue-track queue-track--current' : 'queue-track'} type="button" onClick={onPlay}>
      <div className="queue-track__image" style={coverStyle(track)} />
      <span className="queue-track__copy">
        <span className="queue-track__title">{track?.title}</span>
        <span className="queue-track__artist">{track?.artists?.map((a) => a.name).join(', ')}</span>
      </span>
    </button>
  );
}

export default function QueuePanel({ onClose }) {
  const { state, playTrack, refreshQueue } = usePlayer();

  useEffect(() => {
    refreshQueue();
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, refreshQueue]);

  const upcoming = state.queue.slice(Math.max(0, state.queueIndex + 1));

  return (
    <div className="queue-panel" role="dialog" aria-modal="true" aria-label="Playback queue">
      <div className="queue-panel__header">
        <div>
          <div className="queue-panel__kicker">Aurora queue</div>
          <h2 className="queue-panel__title">Up Next</h2>
        </div>
        <div className="queue-panel__actions">
          <button className="player__btn player__btn--icon" type="button" onClick={refreshQueue} aria-label="Refresh queue">
            <RefreshIcon />
          </button>
          <button className="player__btn player__btn--icon" type="button" onClick={onClose} aria-label="Close queue">
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="queue-panel__body">
        {state.error && <div className="queue-panel__error">{state.error}</div>}
        {state.track && (
          <section className="queue-panel__section">
            <h3>Now playing</h3>
            <QueueTrack track={state.track} current onPlay={() => playTrack(state.track)} />
          </section>
        )}
        {upcoming.length > 0 ? (
          <section className="queue-panel__section">
            <h3>Next</h3>
            {upcoming.map((track, index) => (
              <QueueTrack
                key={`${track.id}-${index}`}
                track={track}
                onPlay={() => playTrack(track, { tracks: upcoming, index })}
              />
            ))}
          </section>
        ) : (
          <div className="state state--compact">Your queue is empty.</div>
        )}
      </div>
    </div>
  );
}
