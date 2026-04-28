import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { player } from '../services/player.js';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const [state, setState] = useState(player.getState());

  useEffect(() => player.subscribe(setState), []);

  const playTrack = useCallback((track, options) => player.playTrack(track, options), []);
  const playContextTracks = useCallback((tracks, index) => player.playContextTracks(tracks, index), []);
  const toggle = useCallback(() => player.togglePlay(), []);
  const next = useCallback(() => player.next(), []);
  const prev = useCallback(() => player.previous(), []);
  const seek = useCallback((seconds) => player.seek(seconds), []);
  const setVolume = useCallback((volume) => player.setVolume(volume), []);
  const toggleMute = useCallback(() => player.toggleMute(), []);
  const setShuffle = useCallback((enabled) => player.setShuffle(enabled), []);
  const cycleRepeat = useCallback(() => player.cycleRepeat(), []);
  const setRepeat = useCallback((mode) => player.setRepeat(mode), []);
  const addToQueue = useCallback((track) => player.addToQueue(track), []);
  const refreshQueue = useCallback(() => player.refreshQueue(), []);
  const clearError = useCallback(() => player.clearError(), []);

  const value = useMemo(() => ({
    currentTrack: state.track,
    state,
    playTrack,
    playContextTracks,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    setShuffle,
    cycleRepeat,
    setRepeat,
    addToQueue,
    refreshQueue,
    clearError,
  }), [
    state,
    playTrack,
    playContextTracks,
    toggle,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    setShuffle,
    cycleRepeat,
    setRepeat,
    addToQueue,
    refreshQueue,
    clearError,
  ]);

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used inside PlayerProvider');
  return ctx;
}
