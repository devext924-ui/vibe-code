import { useCallback, useEffect, useState } from 'react';
import { library } from '../services/library.js';

export function usePlaylist(id) {
  const [playlist, setPlaylist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (isCurrent = () => true) => {
    if (!id) {
      setPlaylist(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await library.initialize();
      if (isCurrent()) setPlaylist(library.getPlaylist(id));
    } catch (err) {
      if (isCurrent()) setError(err);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    let mounted = true;
    load(() => mounted);
    const unsubscribe = library.subscribe(() => {
      if (mounted) load(() => mounted);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [load]);

  return { playlist, loading, error, reload: load };
}
