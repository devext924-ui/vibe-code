import { useNavigate } from 'react-router-dom';
import { PlayIcon } from './Icons.jsx';
import { usePlayer } from '../context/PlayerContext.jsx';
import { coverStyle } from '../utils/covers.js';

export default function PlaylistCard({ item, type = 'playlist' }) {
  const navigate = useNavigate();
  const { playContextTracks } = usePlayer();
  const title = item.title || item.name;
  const canOpen = ['playlist', 'album', 'artist'].includes(type);
  const canQuickPlay = ['playlist', 'album'].includes(type) && item.tracks?.length;
  const description =
    type === 'album'
      ? item.artistNames || item.artists?.map((a) => a.name).join(', ')
      : type === 'artist'
        ? item.genres?.slice(0, 2).join(', ') || item.bio || ''
        : item.description?.replace(/<[^>]+>/g, '') || '';

  const openDetails = () => {
    if (type === 'album') {
      navigate(`/album/${item.id}`);
      return;
    }
    if (type === 'artist') {
      navigate(`/artist/${item.id}`);
      return;
    }
    if (type === 'playlist') {
      navigate(`/playlist/${item.id}`);
    }
  };

  const quickPlay = async (e) => {
    e.stopPropagation();
    await playContextTracks(item.tracks.filter((track) => track.audioUrl), 0);
  };

  return (
    <article className={`playlist-card playlist-card--${type}`}>
      {canOpen && (
        <button className="playlist-card__open" type="button" onClick={openDetails} aria-label={`Open ${title}`} />
      )}
      <div className="playlist-card__image-wrap">
        <div className="playlist-card__image" style={coverStyle(item)} aria-label={title} />
        {canQuickPlay && (
          <button className="playlist-card__play" onClick={quickPlay} aria-label="Play">
            <PlayIcon size={18} />
          </button>
        )}
      </div>
      <h3 className="playlist-card__title">{title}</h3>
      <p className="playlist-card__description">{description}</p>
    </article>
  );
}
