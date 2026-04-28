import { useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { library } from '../services/library.js';
import SearchBar from './SearchBar.jsx';
import { ChevronLeftIcon, ChevronRightIcon } from './Icons.jsx';

export default function Header() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [user, setUser] = useState(() => library.getCurrentUser());
  const [query, setQuery] = useState(params.get('q') || '');
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));

  useEffect(() => library.subscribe(() => setUser(library.getCurrentUser())), []);

  useEffect(() => {
    const updateOnline = () => setOnline(navigator.onLine);
    window.addEventListener('online', updateOnline);
    window.addEventListener('offline', updateOnline);
    return () => {
      window.removeEventListener('online', updateOnline);
      window.removeEventListener('offline', updateOnline);
    };
  }, []);

  // Keep URL and header in sync
  useEffect(() => {
    if (location.pathname === '/search') setQuery(params.get('q') || '');
  }, [location.pathname, params]);

  const onSearchChange = (value) => {
    setQuery(value);
    const trimmed = value.trim();
    if (trimmed) navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    else if (location.pathname === '/search') navigate('/search');
  };

  const initial = user?.displayName?.[0]?.toUpperCase() || '?';

  return (
    <header className="header">
      <div className="header__nav">
        <button className="header__nav-btn" onClick={() => navigate(-1)} aria-label="Back">
          <ChevronLeftIcon />
        </button>
        <button className="header__nav-btn" onClick={() => navigate(1)} aria-label="Forward">
          <ChevronRightIcon />
        </button>
      </div>
      <div className="header__search">
        <SearchBar value={query} onChange={onSearchChange} placeholder="Search songs, artists, albums..." />
      </div>
      <div className="header__right">
        {!online && (
          <div className="network-pill" aria-live="polite">
            Offline mode
          </div>
        )}
        <div className="header__user" title="Local profile">
          <div className="header__user-avatar" style={{ background: user.avatarGradient }}>{initial}</div>
          <span>{user.displayName}</span>
        </div>
      </div>
    </header>
  );
}
