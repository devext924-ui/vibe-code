import { useState } from 'react';
import Modal from './Modal.jsx';
import { library } from '../services/library.js';
import { coverStyle } from '../utils/covers.js';
import { fileToPlaylistCover, normalizeImageUrl } from '../utils/images.js';

export default function PlaylistEditModal({ playlist, onClose, onSaved }) {
  const [title, setTitle] = useState(playlist.title || '');
  const [description, setDescription] = useState(playlist.description || '');
  const [isPublic, setIsPublic] = useState(playlist.visibility === 'public');
  const [coverUrl, setCoverUrl] = useState(playlist.coverUrl || '');
  const [urlDraft, setUrlDraft] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const preview = { ...playlist, coverUrl };

  const onFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const nextCover = await fileToPlaylistCover(file);
      setCoverUrl(nextCover);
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
    if (!title.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const updated = library.updatePlaylist(playlist.id, {
        title,
        description,
        isPublic,
        coverUrl,
      });
      onSaved?.(updated);
      onClose();
    } catch (err) {
      setError(err.message || 'Could not save playlist changes.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      title="Edit playlist"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" type="button" onClick={onClose} disabled={submitting}>Cancel</button>
          <button className="btn btn--primary" type="button" onClick={submit} disabled={!title.trim() || submitting}>
            {submitting ? 'Saving...' : 'Save changes'}
          </button>
        </>
      }
    >
      <form className="form playlist-edit" onSubmit={submit}>
        <div className="cover-editor">
          <div className="cover-editor__preview" style={coverStyle(preview)} aria-label="Playlist cover preview" />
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
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={100}
            autoFocus
          />
        </label>

        <label className="form__field">
          <span className="form__label">Description</span>
          <textarea
            className="form__input"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
          <p className="form__help">Uploaded images are resized for local playlist storage. Web URLs are saved directly when the image can be displayed by the browser.</p>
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
