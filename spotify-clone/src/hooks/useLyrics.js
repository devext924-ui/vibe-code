import { useEffect, useState } from 'react';
import { fetchLyrics } from '../services/lyrics.js';

export function useLyrics(track) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  const artist = track?.artists?.[0]?.name;
  const title = track?.title || track?.name;
  const album = track?.album?.title || track?.album?.name;
  const duration = track?.durationMs || track?.duration_ms;
  const durationSec = duration ? duration / 1000 : null;

  useEffect(() => {
    if (!artist || !title) { setData(null); return; }
    let cancelled = false;
    setLoading(true);
    setData(null);
    fetchLyrics({ artist, title, album, durationSec })
      .then((r) => !cancelled && setData(r))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [artist, title, album, durationSec]);

  return { data, loading };
}
