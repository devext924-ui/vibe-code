import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import LoadingSpinner from '../components/LoadingSpinner.jsx';
import PlaylistGrid from '../components/PlaylistGrid.jsx';
import ShareActions from '../components/ShareActions.jsx';
import SongList from '../components/SongList.jsx';
import DetailHero from '../components/DetailHero.jsx';
import { PlayIcon } from '../components/Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';
import { library } from '../services/library.js';
import {
  getCatalogArtist,
  getCatalogArtistTopTracks,
  getCatalogArtistAlbums,
} from '../services/catalog.js';

function formatFollowers(n) {
  if (!n) return null;
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M followers`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K followers`;
  return `${n} followers`;
}

export default function ArtistDetail() {
  const { id } = useParams();
  const { playContextTracks } = usePlayer();
  const { backend } = useLibrarySnapshot();
  const [artist, setArtist] = useState(null);
  const [topTracks, setTopTracks] = useState([]);
  const [albums, setAlbums] = useState([]);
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
        const local = library.getArtist(id);
        if (local) {
          if (!cancelled) {
            setArtist(local);
            setTopTracks(local.topTracks || []);
            setAlbums(local.albums || []);
            setLoading(false);
          }
          return;
        }

        const opts = { signal: controller.signal };
        const [artistData, tracks, artistAlbums] = await Promise.all([
          getCatalogArtist(id, opts),
          getCatalogArtistTopTracks(id, opts).catch(() => []),
          getCatalogArtistAlbums(id, opts).catch(() => []),
        ]);
        if (!cancelled) {
          setArtist(artistData);
          setTopTracks(tracks);
          setAlbums(artistAlbums);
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

  if (loading || (backend.loading && !artist)) return <LoadingSpinner label="Loading artist..." />;
  if (error) {
    return <EmptyState title="Could not load artist" message={error.message || 'Something went wrong.'} />;
  }
  if (!artist) {
    return <EmptyState title="Artist not found" message="This artist is not available." />;
  }

  const followersText = formatFollowers(artist.followers);

  return (
    <div className="playlist-page artist-page">
      <DetailHero
        eyebrow="Artist"
        title={artist.name}
        description={artist.bio}
        item={artist}
        imageClassName="artist-page__image"
        meta={(
          <>
            {artist.genres?.slice(0, 3).join(', ')}
            {followersText && <span> / {followersText}</span>}
          </>
        )}
      />

      <div className="playlist-actions">
        <button
          className="primary-play"
          type="button"
          onClick={() => playContextTracks(topTracks.filter((track) => track.audioUrl), 0)}
          disabled={!topTracks.some((track) => track.audioUrl)}
          aria-label="Play artist"
        >
          <PlayIcon size={20} />
        </button>
        <ShareActions url={artist.shareUrl} />
      </div>

      {topTracks.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Popular Tracks</h2>
          </div>
          <SongList tracks={topTracks} />
        </section>
      )}

      {albums.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Albums and Singles</h2>
          </div>
          <PlaylistGrid items={albums} type="album" />
        </section>
      )}
    </div>
  );
}
