import { useState } from 'react';
import { usePlayer } from '../context/PlayerContext.jsx';
import LyricsPanel from './LyricsPanel.jsx';
import QueuePanel from './QueuePanel.jsx';
import { coverStyle } from '../utils/covers.js';
import {
  LyricsIcon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PrevIcon,
  QueueIcon,
  RepeatIcon,
  ShuffleIcon,
  VolumeIcon,
} from './Icons.jsx';

function format(seconds) {
  if (!seconds || Number.isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export default function Player() {
  const {
    currentTrack,
    state,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    setShuffle,
    cycleRepeat,
    clearError,
  } = usePlayer();
  const [showLyrics, setShowLyrics] = useState(false);
  const [showQueue, setShowQueue] = useState(false);

  const track = currentTrack || state.track;
  const title = track?.title || 'Nothing playing';
  const artists = track?.artists?.map((a) => a.name).join(', ') || '';

  const progress = state.duration ? (state.current / state.duration) * 100 : 0;
  const playerStyle = track?.coverGradient ? { '--player-art-gradient': track.coverGradient } : undefined;
  const busy = Boolean(state.actionPending);
  const seekToPercent = (pct) => {
    const bounded = Math.max(0, Math.min(1, pct));
    seek(bounded * (state.duration || 0));
  };

  return (
    <>
      {showLyrics && <LyricsPanel onClose={() => setShowLyrics(false)} />}
      {showQueue && <QueuePanel onClose={() => setShowQueue(false)} />}
      <div className={'player' + (track ? ' player--active' : '')} style={playerStyle}>
        <div className="player__track">
          <div className="player__track-img" style={coverStyle(track)} />
          <div className="player__track-info">
            <div className="player__track-title">{title}</div>
            <div className="player__track-artist">{artists}</div>
          </div>
          <button
            className={'player__btn player__btn--icon' + (showLyrics ? ' player__btn--on' : '')}
            title="Lyrics"
            onClick={() => setShowLyrics((v) => !v)}
            aria-label="Show lyrics"
            aria-pressed={showLyrics}
            disabled={!track}
          >
            <LyricsIcon />
          </button>
        </div>

        <div className="player__controls">
          {state.error && (
            <button className="player__error" type="button" onClick={clearError} title="Dismiss">
              {state.error}
            </button>
          )}
          <div className="player__buttons">
            <button
              className={'player__btn' + (state.shuffle ? ' player__btn--on' : '')}
              onClick={() => setShuffle(!state.shuffle)}
              aria-label="Toggle shuffle"
              aria-pressed={state.shuffle}
              disabled={busy}
              title={state.shuffle ? 'Shuffle on' : 'Shuffle off'}
            >
              <ShuffleIcon />
            </button>
            <button className="player__btn" onClick={prev} aria-label="Previous" disabled={busy}><PrevIcon /></button>
            <button className="player__btn player__btn--play" onClick={toggle} aria-label="Play/Pause" disabled={busy || !track}>
              {state.playing ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
            </button>
            <button className="player__btn" onClick={next} aria-label="Next" disabled={busy}><NextIcon /></button>
            <button
              className={'player__btn' + (state.repeatMode !== 'off' ? ' player__btn--on' : '')}
              onClick={cycleRepeat}
              aria-label="Cycle repeat mode"
              aria-pressed={state.repeatMode !== 'off'}
              disabled={busy}
              title={`Repeat ${state.repeatMode}`}
            >
              <RepeatIcon one={state.repeatMode === 'track'} />
            </button>
          </div>
          <div className="player__progress">
            <span>{format(state.current)}</span>
            <div className="progress-track" onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              seekToPercent((e.clientX - rect.left) / rect.width);
            }} onKeyDown={(e) => {
              if (!state.duration) return;
              if (e.key === 'ArrowLeft') {
                e.preventDefault();
                seek(Math.max(0, (state.current || 0) - 5));
              }
              if (e.key === 'ArrowRight') {
                e.preventDefault();
                seek(Math.min(state.duration, (state.current || 0) + 5));
              }
              if (e.key === 'Home') {
                e.preventDefault();
                seek(0);
              }
              if (e.key === 'End') {
                e.preventDefault();
                seek(state.duration);
              }
            }} role="slider" tabIndex={0} aria-label="Playback progress" aria-valuemin="0" aria-valuemax={Math.round(state.duration || 0)} aria-valuenow={Math.round(state.current || 0)}>
              <div className="progress-track__fill" style={{ width: `${progress}%` }} />
              <div className="progress-track__thumb" style={{ left: `${progress}%` }} />
            </div>
            <span>{format(state.duration)}</span>
          </div>
        </div>

        <div className="player__volume">
          <button
            className={'player__btn player__btn--icon' + (showQueue ? ' player__btn--on' : '')}
            type="button"
            onClick={() => setShowQueue((v) => !v)}
            aria-label="Show queue"
            aria-pressed={showQueue}
          >
            <QueueIcon />
          </button>
          <button
            className={'player__btn player__btn--icon' + (state.muted ? ' player__btn--on' : '')}
            type="button"
            onClick={toggleMute}
            aria-label={state.muted ? 'Unmute' : 'Mute'}
            aria-pressed={state.muted}
          >
            <VolumeIcon />
          </button>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={state.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
          />
        </div>
      </div>
    </>
  );
}
