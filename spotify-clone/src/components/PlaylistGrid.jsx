import PlaylistCard from './PlaylistCard.jsx';

export default function PlaylistGrid({ items, type = 'playlist' }) {
  return (
    <div className="playlist-grid">
      {items.map((item) => item && <PlaylistCard key={item.id} item={item} type={type} />)}
    </div>
  );
}
