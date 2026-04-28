import { library } from './library.js';

const prefs = library.getPreferences();

const DEFAULT_STATE = {
  playing: false,
  current: 0,
  duration: 0,
  track: null,
  queue: [],
  queueIndex: -1,
  shuffle: prefs.shuffle,
  repeatMode: prefs.repeatMode,
  volume: prefs.volume,
  muted: false,
  previousVolume: prefs.volume || 0.7,
  actionPending: null,
  error: null,
};

class LocalAudioPlayer {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.listeners = new Set();
    this.state = { ...DEFAULT_STATE };
    this.bindAudio();
    this.audio.volume = this.state.volume;
  }

  bindAudio() {
    this.audio.addEventListener('timeupdate', () => {
      this.patch({ current: this.audio.currentTime || 0 });
    });
    this.audio.addEventListener('durationchange', () => {
      this.patch({ duration: Number.isFinite(this.audio.duration) ? this.audio.duration : this.state.duration });
    });
    this.audio.addEventListener('play', () => this.patch({ playing: true, error: null }));
    this.audio.addEventListener('pause', () => this.patch({ playing: false }));
    this.audio.addEventListener('ended', () => this.handleEnded());
    this.audio.addEventListener('error', () => {
      this.patch({
        playing: false,
        error: 'This audio file could not be loaded. Try another track.',
      });
    });
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  emit() {
    this.listeners.forEach((listener) => listener(this.getState()));
  }

  patch(next) {
    this.state = { ...this.state, ...next };
    this.emit();
  }

  getState() {
    return this.state;
  }

  async loadTrack(track, { autoplay = true } = {}) {
    if (!track?.audioUrl) {
      this.patch({ error: 'No playable audio is stored for this track.' });
      return null;
    }

    this.patch({
      track,
      current: 0,
      duration: track.durationMs ? track.durationMs / 1000 : 0,
      error: null,
      actionPending: autoplay ? 'play' : null,
    });

    this.audio.src = track.audioUrl;
    this.audio.currentTime = 0;
    this.audio.volume = this.state.muted ? 0 : this.state.volume;
    library.recordPlayback(track);

    if (!autoplay) return track;

    try {
      await this.audio.play();
    } catch (err) {
      this.patch({
        playing: false,
        error: err?.name === 'NotAllowedError'
          ? 'Press play to start audio in this browser.'
          : 'Playback could not start for this track.',
      });
    } finally {
      this.patch({ actionPending: null });
    }
    return track;
  }

  playTrack(track, { tracks, index = 0 } = {}) {
    const queue = tracks?.length ? tracks : [track];
    const queueIndex = Math.max(0, index);
    this.patch({ queue, queueIndex });
    return this.loadTrack(queue[queueIndex] || track);
  }

  playContextTracks(tracks, index = 0) {
    if (!tracks?.length) return Promise.resolve(null);
    return this.playTrack(tracks[index] || tracks[0], { tracks, index });
  }

  togglePlay() {
    if (!this.state.track) return Promise.resolve(null);
    return this.state.playing ? this.pause() : this.resume();
  }

  pause() {
    this.audio.pause();
    return Promise.resolve();
  }

  async resume() {
    if (!this.state.track) return null;
    try {
      await this.audio.play();
    } catch {
      this.patch({ error: 'Playback could not start. Try selecting the track again.' });
    }
    return null;
  }

  next() {
    const nextIndex = this.getNextIndex();
    if (nextIndex === null) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.patch({ playing: false, current: 0 });
      return Promise.resolve(null);
    }
    this.patch({ queueIndex: nextIndex });
    return this.loadTrack(this.state.queue[nextIndex]);
  }

  previous() {
    if (this.audio.currentTime > 4) {
      this.seek(0);
      return Promise.resolve(null);
    }
    const previousIndex = this.getPreviousIndex();
    if (previousIndex === null) return Promise.resolve(null);
    this.patch({ queueIndex: previousIndex });
    return this.loadTrack(this.state.queue[previousIndex]);
  }

  getNextIndex() {
    const { queue, queueIndex, repeatMode, shuffle } = this.state;
    if (!queue.length) return null;
    if (repeatMode === 'track') return queueIndex;
    if (shuffle && queue.length > 1) {
      const choices = queue.map((_, index) => index).filter((index) => index !== queueIndex);
      return choices[Math.floor(Math.random() * choices.length)];
    }
    if (queueIndex + 1 < queue.length) return queueIndex + 1;
    if (repeatMode === 'context') return 0;
    return null;
  }

  getPreviousIndex() {
    const { queue, queueIndex, repeatMode } = this.state;
    if (!queue.length) return null;
    if (queueIndex > 0) return queueIndex - 1;
    if (repeatMode === 'context') return queue.length - 1;
    return null;
  }

  handleEnded() {
    this.next();
  }

  seek(seconds) {
    const next = Math.max(0, Math.min(seconds, this.state.duration || seconds));
    this.audio.currentTime = next;
    this.patch({ current: next });
    return Promise.resolve();
  }

  setVolume(volume) {
    const bounded = Math.max(0, Math.min(1, volume));
    this.audio.volume = this.state.muted ? 0 : bounded;
    library.updatePreferences({ volume: bounded });
    this.patch({
      volume: bounded,
      previousVolume: bounded > 0 ? bounded : this.state.previousVolume,
      muted: bounded === 0,
    });
    return Promise.resolve();
  }

  toggleMute() {
    if (this.state.muted || this.state.volume === 0) {
      const restored = this.state.previousVolume || 0.7;
      this.audio.volume = restored;
      this.patch({ muted: false, volume: restored });
      library.updatePreferences({ volume: restored });
      return Promise.resolve();
    }
    this.audio.volume = 0;
    this.patch({ muted: true, previousVolume: this.state.volume || 0.7 });
    return Promise.resolve();
  }

  setShuffle(enabled) {
    library.updatePreferences({ shuffle: enabled });
    this.patch({ shuffle: enabled });
    return Promise.resolve();
  }

  cycleRepeat() {
    const next = this.state.repeatMode === 'off'
      ? 'context'
      : this.state.repeatMode === 'context'
        ? 'track'
        : 'off';
    return this.setRepeat(next);
  }

  setRepeat(mode) {
    library.updatePreferences({ repeatMode: mode });
    this.patch({ repeatMode: mode });
    return Promise.resolve();
  }

  addToQueue(track) {
    if (!track) return Promise.resolve(null);
    this.patch({ queue: [...this.state.queue, track] });
    return Promise.resolve(track);
  }

  refreshQueue() {
    return Promise.resolve({
      currentlyPlaying: this.state.track,
      items: this.state.queue.slice(Math.max(0, this.state.queueIndex + 1)),
    });
  }

  clearError() {
    this.patch({ error: null });
  }
}

export const player = new LocalAudioPlayer();
