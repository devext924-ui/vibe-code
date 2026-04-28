import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import EmptyState from '../components/EmptyState.jsx';
import SongList from '../components/SongList.jsx';
import { UploadIcon } from '../components/Icons.jsx';
import { useLibrarySnapshot } from '../hooks/useLibrary.js';
import { library } from '../services/library.js';
import { suggestTitleFromFile } from '../services/repositories/localContentRepository.js';
import { fileToPlaylistCover } from '../utils/images.js';

function formatBytes(bytes) {
  if (!bytes) return '';
  if (bytes < 1_000_000) return `${Math.round(bytes / 1000)} KB`;
  return `${(bytes / 1_000_000).toFixed(1)} MB`;
}

function readAudioDuration(file) {
  return new Promise((resolve) => {
    const audio = new Audio();
    const url = URL.createObjectURL(file);
    const cleanup = () => {
      audio.removeAttribute('src');
      URL.revokeObjectURL(url);
    };
    audio.preload = 'metadata';
    audio.onloadedmetadata = () => {
      const durationMs = Number.isFinite(audio.duration) ? Math.round(audio.duration * 1000) : 0;
      cleanup();
      resolve(durationMs);
    };
    audio.onerror = () => {
      cleanup();
      resolve(0);
    };
    audio.src = url;
  });
}

async function createDraft(file, index) {
  return {
    id: `${file.name}-${file.lastModified}-${index}`,
    file,
    title: suggestTitleFromFile(file),
    artistName: 'Unknown Artist',
    albumTitle: '',
    releaseYear: '',
    trackNumber: index + 1,
    durationMs: await readAudioDuration(file),
  };
}

export default function ImportMusic() {
  const snapshot = useLibrarySnapshot();
  const [drafts, setDrafts] = useState([]);
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState(null);
  const [importedTracks, setImportedTracks] = useState([]);

  const ownedTracks = snapshot.ownedTracks || [];
  const totalSize = useMemo(
    () => drafts.reduce((sum, draft) => sum + (draft.file?.size || 0), 0),
    [drafts],
  );

  const updateDraft = (id, patch) => {
    setDrafts((current) => current.map((draft) => (draft.id === id ? { ...draft, ...patch } : draft)));
  };

  const onFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    setError(null);
    setMessage('');
    if (!files.length) return;

    const audioFiles = files.filter((file) => file.type?.startsWith('audio/') || /\.(mp3|m4a|aac|wav|ogg|oga|flac|webm)$/i.test(file.name));
    if (!audioFiles.length) {
      setError(new Error('Choose audio files to import.'));
      return;
    }

    setBusy(true);
    try {
      const nextDrafts = await Promise.all(audioFiles.map(createDraft));
      setDrafts((current) => [...current, ...nextDrafts]);
      setMessage(`${nextDrafts.length} file${nextDrafts.length === 1 ? '' : 's'} ready to import.`);
    } finally {
      setBusy(false);
    }
  };

  const onCover = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    try {
      setCoverPreview(await fileToPlaylistCover(file));
      setCoverFile(file);
    } catch (err) {
      setError(err);
    }
  };

  const removeDraft = (id) => {
    setDrafts((current) => current.filter((draft) => draft.id !== id));
  };

  const importTracks = async () => {
    setBusy(true);
    setError(null);
    setMessage('');
    try {
      const result = await library.importAudioFiles(drafts.map((draft) => ({
        ...draft,
        coverFile,
      })));
      setImportedTracks(result.tracks);
      setDrafts([]);
      setMessage(`Imported ${result.importedCount} track${result.importedCount === 1 ? '' : 's'}.`);
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-stack import-page">
      <section className="page-intro">
        <div>
          <p className="page-kicker">Your catalog</p>
          <h1 className="page-title">Import Music</h1>
          <div className="page-meta">
            <span>{ownedTracks.length} local track{ownedTracks.length === 1 ? '' : 's'}</span>
            {drafts.length > 0 && <span>{drafts.length} ready / {formatBytes(totalSize)}</span>}
          </div>
        </div>
        <div className="page-actions">
          <label className="btn btn--primary import-page__file-btn">
            <UploadIcon /> Choose audio
            <input type="file" accept="audio/*" multiple onChange={onFiles} disabled={busy} />
          </label>
        </div>
      </section>

      <section className="import-drop">
        <div>
          <h2 className="section-title">Device Audio</h2>
          <p>
            Choose audio files from this device. The audio, metadata, and artwork are saved in this browser for playback here,
            including when the network is unavailable.
          </p>
        </div>
        <label className="btn btn--ghost import-page__file-btn">
          Add files
          <input type="file" accept="audio/*" multiple onChange={onFiles} disabled={busy} />
        </label>
      </section>

      {message && <div className="inline-toast">{message}</div>}
      {error && <div className="form__error">{error.message || 'Import failed.'}</div>}

      {drafts.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Review Metadata</h2>
            <button className="btn btn--primary" type="button" onClick={importTracks} disabled={busy}>
              {busy ? 'Importing...' : 'Import tracks'}
            </button>
          </div>

          <div className="import-cover">
            <div className="cover-editor__preview" style={coverPreview ? { backgroundImage: `url("${coverPreview}")` } : undefined} />
            <div className="cover-editor__controls">
              <label className="btn btn--ghost cover-editor__upload">
                Album artwork
                <input type="file" accept="image/*" onChange={onCover} disabled={busy} />
              </label>
              {coverFile && (
                <button className="btn btn--ghost" type="button" onClick={() => { setCoverFile(null); setCoverPreview(''); }}>
                  Remove artwork
                </button>
              )}
            </div>
          </div>

          <div className="import-list">
            {drafts.map((draft) => (
              <div className="import-row" key={draft.id}>
                <div className="import-row__file">
                  <strong>{draft.file.name}</strong>
                  <span>{formatBytes(draft.file.size)}</span>
                </div>
                <label className="form__field">
                  <span className="form__label">Title</span>
                  <input className="form__input" value={draft.title} onChange={(e) => updateDraft(draft.id, { title: e.target.value })} />
                </label>
                <label className="form__field">
                  <span className="form__label">Artist</span>
                  <input className="form__input" value={draft.artistName} onChange={(e) => updateDraft(draft.id, { artistName: e.target.value })} />
                </label>
                <label className="form__field">
                  <span className="form__label">Album</span>
                  <input className="form__input" value={draft.albumTitle} onChange={(e) => updateDraft(draft.id, { albumTitle: e.target.value })} />
                </label>
                <label className="form__field import-row__short">
                  <span className="form__label">Year</span>
                  <input className="form__input" value={draft.releaseYear} onChange={(e) => updateDraft(draft.id, { releaseYear: e.target.value })} inputMode="numeric" />
                </label>
                <label className="form__field import-row__short">
                  <span className="form__label">#</span>
                  <input className="form__input" value={draft.trackNumber} onChange={(e) => updateDraft(draft.id, { trackNumber: e.target.value })} inputMode="numeric" />
                </label>
                <button className="btn btn--ghost import-row__remove" type="button" onClick={() => removeDraft(draft.id)} disabled={busy}>
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {importedTracks.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Imported</h2>
            <Link className="btn btn--ghost" to={`/search?q=${encodeURIComponent(importedTracks[0]?.title || '')}`}>Search imported</Link>
          </div>
          <SongList tracks={importedTracks} />
        </section>
      )}

      {!drafts.length && !ownedTracks.length && !importedTracks.length && (
        <EmptyState
          title="No local tracks yet"
          message="Import audio from this device to build your catalog."
        />
      )}

      {!drafts.length && ownedTracks.length > 0 && (
        <section className="content-section">
          <div className="section-heading">
            <h2 className="section-title">Local Tracks</h2>
          </div>
          <SongList tracks={ownedTracks} />
        </section>
      )}
    </div>
  );
}
