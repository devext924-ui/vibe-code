import { useMemo, useState } from 'react';
import Modal from './Modal.jsx';
import { library } from '../services/library.js';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';
import { coverStyle } from '../utils/covers.js';
import { SOURCES } from '../domain/entities.js';
import { PlusIcon } from './Icons.jsx';

export default function AddToPlaylistModal({ track, onClose, onAdded }) {
  const snapshot = useLibrarySnapshot();
  const playlists = useMemo(
    () => (snapshot.userPlaylists || []).filter(
      (playlist) => !playlist.source || playlist.source === SOURCES.AURORA || playlist.source === SOURCES.LOCAL
    ),
    [snapshot.userPlaylists]
  );
  const [newName, setNewName] = useState('');
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState(null);
  const [duplicateChoice, setDuplicateChoice] = useState(null);

  const finish = (result, playlistTitle) => {
    onAdded?.({
      ...result,
      message: result.duplicate && !result.allowedDuplicate
        ? `"${track.title}" is already in ${playlistTitle}.`
        : `Added "${track.title}" to ${playlistTitle}.`,
    });
    onClose();
  };

  const addToPlaylist = async (playlist) => {
    setBusyId(playlist.id);
    setError(null);
    setDuplicateChoice(null);
    try {
      const result = library.addTrackToPlaylist(playlist.id, track);
      if (result.duplicate && !result.added) {
        setDuplicateChoice({ playlist });
        return;
      }
      finish(result, playlist.title);
    } catch (err) {
      setError(err.message || 'Could not add this song.');
    } finally {
      setBusyId('');
    }
  };

  const addDuplicateAnyway = async () => {
    if (!duplicateChoice?.playlist) return;
    const playlist = duplicateChoice.playlist;
    setBusyId(`${playlist.id}:duplicate`);
    setError(null);
    try {
      const result = library.addTrackToPlaylist(playlist.id, track, { allowDuplicate: true });
      finish(result, playlist.title);
    } catch (err) {
      setError(err.message || 'Could not add this song.');
    } finally {
      setBusyId('');
    }
  };

  const createAndAdd = async (e) => {
    e.preventDefault();
    const title = newName.trim();
    if (!title) return;
    setBusyId('new');
    setError(null);
    try {
      const playlist = library.createPlaylist({ title });
      const result = library.addTrackToPlaylist(playlist.id, track);
      finish(result, playlist.title);
    } catch (err) {
      setError(err.message || 'Could not create that playlist.');
    } finally {
      setBusyId('');
    }
  };

  return (
    <Modal title="Add to playlist" onClose={onClose}>
      <div className="add-playlist">
        <div className="add-playlist__track">
          <div className="add-playlist__track-art" style={coverStyle(track)} />
          <div className="add-playlist__track-copy">
            <div className="add-playlist__track-title">{track.title}</div>
            <div className="add-playlist__track-meta">{track.artistNames || track.artists?.map((artist) => artist.name).join(', ')}</div>
          </div>
        </div>

        {playlists.length > 0 && (
          <div className="playlist-picker" aria-label="Choose playlist">
            {playlists.map((playlist) => (
              <button
                key={playlist.id}
                className="playlist-picker__item"
                type="button"
                onClick={() => addToPlaylist(playlist)}
                disabled={Boolean(busyId)}
              >
                <span className="playlist-picker__art" style={coverStyle(playlist)} />
                <span className="playlist-picker__copy">
                  <span className="playlist-picker__title">{playlist.title}</span>
                  <span className="playlist-picker__meta">
                    {playlist.trackCount || 0} song{playlist.trackCount === 1 ? '' : 's'}
                    {playlist.tracks?.some((item) => item.id === track.id) ? ' / already added' : ''}
                  </span>
                </span>
                <span className="playlist-picker__action">{busyId === playlist.id ? 'Adding...' : 'Add'}</span>
              </button>
            ))}
          </div>
        )}

        {duplicateChoice && (
          <div className="duplicate-confirm" role="status">
            <div>
              <strong>Already added</strong>
              <span>"{track.title}" is already in {duplicateChoice.playlist.title}.</span>
            </div>
            <div className="duplicate-confirm__actions">
              <button className="btn btn--ghost" type="button" onClick={() => setDuplicateChoice(null)} disabled={Boolean(busyId)}>
                Cancel
              </button>
              <button className="btn btn--primary" type="button" onClick={addDuplicateAnyway} disabled={Boolean(busyId)}>
                {busyId ? 'Adding...' : 'Add anyway'}
              </button>
            </div>
          </div>
        )}

        <form className="form add-playlist__new" onSubmit={createAndAdd}>
          <label className="form__field">
            <span className="form__label">New playlist</span>
            <input
              className="form__input"
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Playlist name"
              maxLength={100}
            />
          </label>
          <button className="btn btn--primary" type="submit" disabled={!newName.trim() || Boolean(busyId)}>
            <PlusIcon /> {busyId === 'new' ? 'Creating...' : 'Create and add'}
          </button>
        </form>

        {error && <div className="form__error">{error}</div>}
      </div>
    </Modal>
  );
}
