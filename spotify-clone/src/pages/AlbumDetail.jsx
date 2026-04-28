import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import ShareActions from '../components/ShareActions.jsx';
import SongList from '../components/SongList.jsx';
import DetailHero from '../components/DetailHero.jsx';
import { HeartIcon, PlayIcon } from '../components/Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';
import { library } from '../services/library.js';
import { getCatalogAlbum } from '../services/catalog.js';

export default function AlbumDetail() {
  const { id } = useParams();
  const { playContextTracks } = usePlayer();
  const { backend } = useLibrarySnapshot();
  const [album, setAlbum] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const controller = new AbortController();

    async function load() {
      setLoading(true);
      setError(null);

      try {
        await library.initialize();
        const local = library.getAlbum(id);
        if (local) {
          if (!cancelled) {
            setAlbum(local);
            setLoading(false);
          }
          return;
        }

        const result = await getCatalogAlbum(id, { signal: controller.signal });
        if (!cancelled) {
          setAlbum(result);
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

  if (loading || (backend.loading && !album)) return <LoadingSpinner label="Loading album..." />;
  if (error) {
    return <EmptyState title="Could not load album" message={error.message || 'Something went wrong.'} />;
  }
  if (!album) {
    return <EmptyState title="Album not found" message="This album is not available." />;
  }

  const saved = library.isAlbumSaved(album.id);
  const tracks = album.tracks || [];

  return (
    <div className="playlist-page album-page">
      <DetailHero
        eyebrow={album.albumType || 'Album'}
        title={album.title}
        description={album.label}
        item={album}
        meta={`${album.artistNames}${album.releaseYear ? ` / ${album.releaseYear}` : ''} / ${album.totalTracks || tracks.length} track${(album.totalTracks || tracks.length) === 1 ? '' : 's'}`}
      />

      <div className="playlist-actions">
        <button
          className="primary-play"
          type="button"
          onClick={() => playContextTracks(tracks.filter((track) => track.audioUrl), 0)}
          disabled={!tracks.some((track) => track.audioUrl)}
          aria-label="Play album"
        >
          <PlayIcon size={20} />
        </button>
        <button
          className={'btn btn--ghost' + (saved ? ' btn--active' : '')}
          type="button"
          onClick={() => library.toggleAlbumSaved(album.id)}
        >
          <HeartIcon filled={saved} /> {saved ? 'Saved album' : 'Save album'}
        </button>
        <ShareActions url={album.shareUrl} />
      </div>

      <SongList tracks={tracks} showAlbum={false} />

      {album.copyrights?.length > 0 && (
        <div className="album-page__copyright">
          {album.copyrights.map((c, i) => <p key={i}>{c}</p>)}
        </div>
      )}
    </div>
  );
}
