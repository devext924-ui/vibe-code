import { useState } from 'react';
import Modal from './Modal.jsx';
import { library } from '../services/library.js';
import { coverStyle } from '../utils/covers.js';
import { fileToPlaylistCover, normalizeImageUrl } from '../utils/images.js';

export default function CreatePlaylistModal({ onClose, onCreated }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [isPublic, setIsPublic] = useState(false);
  const [coverUrl, setCoverUrl] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const onFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      setCoverUrl(await fileToPlaylistCover(file));
      setUrlDraft('');
    } catch (err) {
      setError(err.message || 'Could not use that image.');
    } finally {
      e.target.value = '';
    }
  };

  const useUrl = () => {
    setError(null);
    try {
      setCoverUrl(normalizeImageUrl(urlDraft));
    } catch (err) {
      setError(err.message || 'Enter a valid image URL.');
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSubmitting(true); setError(null);
    try {
      const playlist = library.createPlaylist({
        title: name.trim(), description: description.trim(), isPublic, coverUrl,
      });
      onCreated?.(playlist);
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to create playlist');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Create playlist"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn btn--primary" onClick={submit} disabled={!name.trim() || submitting}>
            {submitting ? 'Creating...' : 'Create'}
          </button>
        </>
      }
    >
      <form onSubmit={submit} className="form">
        <div className="cover-editor">
          <div className="cover-editor__preview" style={coverStyle({ coverUrl })} aria-label="Playlist cover preview" />
          <div className="cover-editor__controls">
            <label className="btn btn--ghost cover-editor__upload">
              Upload image
              <input type="file" accept="image/*" onChange={onFileChange} />
            </label>
            {coverUrl && (
              <button className="btn btn--ghost" type="button" onClick={() => setCoverUrl('')}>
                Remove cover
              </button>
            )}
          </div>
        </div>
        <label className="form__field">
          <span className="form__label">Name</span>
          <input
            className="form__input"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Playlist name"
            autoFocus
            maxLength={100}
          />
        </label>
        <label className="form__field">
          <span className="form__label">Description</span>
          <textarea
            className="form__input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Optional"
            rows={3}
            maxLength={300}
          />
        </label>
        <div className="form__field">
          <span className="form__label">Cover image URL</span>
          <div className="input-row">
            <input
              className="form__input"
              type="url"
              value={urlDraft}
              onChange={(e) => setUrlDraft(e.target.value)}
              placeholder="https://..."
            />
            <button className="btn btn--ghost" type="button" onClick={useUrl} disabled={!urlDraft.trim()}>
              Use URL
            </button>
          </div>
        </div>
        <label className="form__checkbox">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          <span>Make this playlist public</span>
        </label>
        {error && <div className="form__error">{error}</div>}
      </form>
    </Modal>
  );
}
