import { SearchIcon } from './Icons.jsx';

export default function SearchBar({ value, onChange, placeholder = 'Search songs, artists, albums...' }) {
  return (
    <div className="search-bar">
      <span className="search-bar__icon" aria-hidden="true">
        <SearchIcon />
      </span>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        autoFocus
      />
    </div>
  );
}
