import { useCallback, useEffect, useState } from 'react';
import { library } from '../services/library.js';

export function useSearch(query) {
  const [results, setResults] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const runSearch = useCallback(async (rawQuery, { isCurrent = () => true, signal } = {}) => {
    const q = (rawQuery || '').trim();
    if (!q) {
      setResults(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await library.initialize();
      const next = await library.search(q, { signal });
      if (isCurrent()) setResults(next);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      if (isCurrent()) {
        // Don't clear previous results on error — prevents the "flash results
        // then blank screen" behavior when a follow-up search request fails.
        // Previous results stay visible; the error is surfaced alongside them.
        setError(err);
      }
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const q = (query || '').trim();
    if (!q) {
      setResults(null);
      setError(null);
      setLoading(false);
      return undefined;
    }

    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => runSearch(q, {
      isCurrent: () => !cancelled,
      signal: controller.signal,
    }), 220);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [query, runSearch]);

  return { results, loading, error, refresh: () => runSearch(query) };
}
