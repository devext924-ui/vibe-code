import { useCallback, useEffect, useState } from 'react';
import { library } from '../services/library.js';

export function useFeaturedPlaylists() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdated, setLastUpdated] = useState(null);

  const load = useCallback(async (isCurrent = () => true) => {
    setLoading(true);
    setError(null);
    try {
      await library.initialize();
      if (isCurrent()) {
        setData(library.getHomeData());
        setLastUpdated(new Date());
      }
    } catch (err) {
      if (isCurrent()) setError(err);
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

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

  return { data, loading, error, lastUpdated, refresh: load };
}
