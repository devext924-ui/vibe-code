import { NavLink, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';
import CreatePlaylistModal from './CreatePlaylistModal.jsx';
import { HomeIcon, SearchIcon, PlusIcon, HeartIcon, ClockIcon, UploadIcon } from './Icons.jsx';

export default function Sidebar() {
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const { userPlaylists } = useLibrarySnapshot();

  const onCreated = (playlist) => {
    navigate(`/playlist/${playlist.id}`);
  };

  return (
    <>
      <aside className="sidebar">
        <div className="sidebar__logo">
          <span className="sidebar__logo-mark" aria-hidden="true">
            <span className="sidebar__logo-glyph">A</span>
          </span>
          <span>Aurora</span>
        </div>

        <nav className="sidebar__nav" aria-label="Primary">
          <NavLink to="/" end className={({ isActive }) => 'sidebar__link' + (isActive ? ' sidebar__link--active' : '')}>
            <HomeIcon /> Home
          </NavLink>
          <NavLink to="/search" className={({ isActive }) => 'sidebar__link' + (isActive ? ' sidebar__link--active' : '')}>
            <SearchIcon /> Search
          </NavLink>
          <NavLink to="/saved" className={({ isActive }) => 'sidebar__link' + (isActive ? ' sidebar__link--active' : '')}>
            <HeartIcon /> Saved Tracks
          </NavLink>
          <NavLink to="/recent" className={({ isActive }) => 'sidebar__link' + (isActive ? ' sidebar__link--active' : '')}>
            <ClockIcon /> Recently Played
          </NavLink>
          <NavLink to="/import" className={({ isActive }) => 'sidebar__link' + (isActive ? ' sidebar__link--active' : '')}>
            <UploadIcon /> Import Music
          </NavLink>
        </nav>

        <div className="sidebar__actions">
          <button className="sidebar__action" onClick={() => setShowCreate(true)}>
            <PlusIcon /> Create Playlist
          </button>
        </div>

        <div className="sidebar__library">
          <div className="sidebar__section-title">
            <span>Your Library</span>
            {userPlaylists.length > 0 && <span>{userPlaylists.length}</span>}
          </div>
          {userPlaylists.length > 0 ? (
            <div className="sidebar__playlists" aria-label="Your playlists">
              {userPlaylists.map((p) => (
                <NavLink
                  key={p.id}
                  to={`/playlist/${p.id}`}
                  className={({ isActive }) => 'sidebar__playlist' + (isActive ? ' sidebar__playlist--active' : '')}
                  title={p.title}
                >
                  {p.title}
                </NavLink>
              ))}
            </div>
          ) : (
            <div className="sidebar__empty">Your saved playlists will appear here.</div>
          )}
        </div>
      </aside>

      {showCreate && <CreatePlaylistModal onClose={() => setShowCreate(false)} onCreated={onCreated} />}
    </>
  );
}
