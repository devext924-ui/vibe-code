import { useEffect, useState } from 'react';
import { library } from '../services/library.js';

export function useLibrarySnapshot() {
  const [snapshot, setSnapshot] = useState(() => library.getSnapshot());

  useEffect(() => {
    let mounted = true;
    library.initialize().then((next) => {
      if (mounted) setSnapshot(next);
    });
    const unsubscribe = library.subscribe((next) => {
      if (mounted) setSnapshot(next);
    });
    return () => {
      mounted = false;
      unsubscribe();
    };
  }, []);

  return snapshot;
}
