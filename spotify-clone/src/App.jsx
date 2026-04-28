import { useState } from 'react';
import { Routes, Route, Navigate, NavLink, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar.jsx';
import Header from './components/Header.jsx';
import Player from './components/Player.jsx';
import CreatePlaylistModal from './components/CreatePlaylistModal.jsx';
import Home from './pages/Home.jsx';
import PlaylistDetail from './pages/PlaylistDetail.jsx';
import AlbumDetail from './pages/AlbumDetail.jsx';
import ArtistDetail from './pages/ArtistDetail.jsx';
import SavedTracks from './pages/SavedTracks.jsx';
import RecentlyPlayed from './pages/RecentlyPlayed.jsx';
import SearchPage from './pages/Search.jsx';
import TrackDetail from './pages/TrackDetail.jsx';
import ImportMusic from './pages/ImportMusic.jsx';
import { ClockIcon, HeartIcon, HomeIcon, PlusIcon, SearchIcon, UploadIcon } from './components/Icons.jsx';

function MobileNav() {
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);

  const onCreated = (playlist) => {
    navigate(`/playlist/${playlist.id}`);
  };

  return (
    <>
      <nav className="mobile-nav" aria-label="Primary">
        <NavLink to="/" end className={({ isActive }) => 'mobile-nav__item' + (isActive ? ' mobile-nav__item--active' : '')}>
          <HomeIcon />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className={({ isActive }) => 'mobile-nav__item' + (isActive ? ' mobile-nav__item--active' : '')}>
          <SearchIcon />
          <span>Search</span>
        </NavLink>
        <NavLink to="/saved" className={({ isActive }) => 'mobile-nav__item' + (isActive ? ' mobile-nav__item--active' : '')}>
          <HeartIcon />
          <span>Saved</span>
        </NavLink>
        <NavLink to="/recent" className={({ isActive }) => 'mobile-nav__item' + (isActive ? ' mobile-nav__item--active' : '')}>
          <ClockIcon />
          <span>Recent</span>
        </NavLink>
        <NavLink to="/import" className={({ isActive }) => 'mobile-nav__item' + (isActive ? ' mobile-nav__item--active' : '')}>
          <UploadIcon />
          <span>Import</span>
        </NavLink>
        <button className="mobile-nav__item" type="button" onClick={() => setShowCreate(true)}>
          <PlusIcon />
          <span>Create</span>
        </button>
      </nav>

      {showCreate && <CreatePlaylistModal onClose={() => setShowCreate(false)} onCreated={onCreated} />}
    </>
  );
}

export default function App() {
  return (
    <div className="app">
      <Sidebar />
      <div className="app__main">
        <Header />
        <main className="app__content">
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/playlist/:id" element={<PlaylistDetail />} />
            <Route path="/album/:id" element={<AlbumDetail />} />
            <Route path="/artist/:id" element={<ArtistDetail />} />
            <Route path="/saved" element={<SavedTracks />} />
            <Route path="/liked" element={<Navigate to="/saved" replace />} />
            <Route path="/recent" element={<RecentlyPlayed />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/track/:id" element={<TrackDetail />} />
            <Route path="/import" element={<ImportMusic />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
      <MobileNav />
      <Player />
    </div>
  );
}
