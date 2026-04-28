import { useEffect, useMemo, useRef } from 'react';
import { useLyrics } from '../hooks/useLyrics.js';
import { usePlayer } from '../context/PlayerContext.jsx';
import { CloseIcon } from './Icons.jsx';

export default function LyricsPanel({ onClose }) {
  const { currentTrack, state, seek } = usePlayer();
  const { data, loading } = useLyrics(currentTrack);
  const activeRef = useRef(null);

  // Which synced line is currently active based on player position
  const activeIdx = useMemo(() => {
    if (!data?.synced?.length) return -1;
    const t = state.current || 0;
    let idx = -1;
    for (let i = 0; i < data.synced.length; i++) {
      if (t + 0.05 >= data.synced[i].time) idx = i;
      else break;
    }
    return idx;
  }, [data, state.current]);

  // Auto-scroll current line into center
  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [activeIdx]);

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hasSynced = data?.synced?.length > 0;

  return (
    <div className="lyrics-panel" role="dialog" aria-modal="true" aria-label="Lyrics">
      <div className="lyrics-panel__header">
        <div className="lyrics-panel__heading">
          <div className="lyrics-panel__title">{currentTrack?.title || 'No track playing'}</div>
          <div className="lyrics-panel__artist">
            {currentTrack?.artists?.map((a) => a.name).join(', ')}
          </div>
        </div>
        <button className="lyrics-panel__close" onClick={onClose} aria-label="Close lyrics">
          <CloseIcon />
        </button>
      </div>

      <div className="lyrics-panel__body">
        {!currentTrack && <div className="state">Play a song to see its lyrics.</div>}
        {currentTrack && loading && <div className="state">Loading lyrics...</div>}
        {currentTrack && !loading && data?.instrumental && (
          <div className="state">This track is instrumental.</div>
        )}
        {currentTrack && !loading && !data && (
          <div className="state">Lyrics not available for this track yet.</div>
        )}

        {hasSynced && (
          <div className="lyrics-synced">
            {data.synced.map((line, i) => (
              <div
                key={i}
                ref={i === activeIdx ? activeRef : null}
                className={
                  'lyrics-line' +
                  (i === activeIdx ? ' lyrics-line--active' : '') +
                  (i < activeIdx ? ' lyrics-line--passed' : '')
                }
                onClick={() => seek(line.time)}
                title="Click to jump to this line"
              >
                {line.text || '...'}
              </div>
            ))}
          </div>
        )}

        {!hasSynced && data?.plain && (
          <pre className="lyrics-panel__text">{data.plain}</pre>
        )}
      </div>
    </div>
  );
}
