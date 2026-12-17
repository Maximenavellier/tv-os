import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { audioEngine } from '../core/audio/AudioEngine';
import { createInitialDemoTracks, ensureDemoTrackSrc } from '../core/audio/demoTracks';
import { parseAudioTags } from '../core/audio/id3Parser';
import type { RepeatMode, Track } from '../types/music';

interface MusicPlayerContextValue {
  tracks: Track[];
  currentIndex: number;
  currentTrack: Track | null;
  isPlaying: boolean;
  isLoadingTrack: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  isLiveCapture: boolean;
  isCurrentTrackLiked: boolean;
  ytmBridgeConnected: boolean;
  statusMessage: string | null;
  playTrackAt: (index: number) => Promise<void>;
  togglePlay: () => Promise<void>;
  nextTrack: () => Promise<void>;
  prevTrack: () => Promise<void>;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  toggleLikeCurrentTrack: () => Promise<void>;
  addLocalFiles: (files: FileList | File[]) => Promise<void>;
  addAndPlayTrack: (track: Track) => void;
  removeTrack: (id: string) => void;
  startLiveCapture: () => Promise<void>;
  stopLiveCapture: () => void;
  clearStatus: () => void;
}

const MusicPlayerContext = createContext<MusicPlayerContextValue | null>(null);

const SUPPORTED_EXT = /\.(mp3|wav|ogg|flac|m4a|aac|opus)$/i;

interface LiveMediaMeta {
  active: boolean;
  title: string;
  artist: string;
  album: string;
  app: string;
  status: string;
  posSec: number;
  durSec: number;
  liked: boolean;
  bridgeConnected: boolean;
  coverUrl: string | null;
  fetchedAt: number;
}

const LIKED_STORAGE_KEY = 'tvos_liked_tracks';

function loadLikedTrackIds(): Set<string> {
  try {
    const raw = localStorage.getItem(LIKED_STORAGE_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

async function sendSmtcControl(action: 'toggle' | 'next' | 'prev' | 'seek', positionSec?: number) {
  try {
    await fetch('/api/now-playing/control', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(
        action === 'seek' && typeof positionSec === 'number'
          ? { action, positionSec }
          : { action },
      ),
    });
  } catch {
    // ignore control error if server offline
  }
}

export function MusicPlayerProvider({ children }: { children: ReactNode }) {
  const [tracks, setTracks] = useState<Track[]>(() => createInitialDemoTracks());
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isLoadingTrack, setIsLoadingTrack] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [volume, setVolumeState] = useState<number>(0.85);
  const [muted, setMuted] = useState<boolean>(false);
  const [shuffle, setShuffle] = useState<boolean>(false);
  const [repeat, setRepeat] = useState<RepeatMode>('all');
  const [isLiveCapture, setIsLiveCapture] = useState<boolean>(false);
  const [liveMeta, setLiveMeta] = useState<LiveMediaMeta | null>(null);
  const [liveClockTime, setLiveClockTime] = useState<number>(0);
  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(() => loadLikedTrackIds());
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const tracksRef = useRef(tracks);
  tracksRef.current = tracks;
  const currentIndexRef = useRef(currentIndex);
  currentIndexRef.current = currentIndex;
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;

  const localCurrentTrack = tracks[currentIndex] ?? null;

  const hasLiveMeta = isLiveCapture && Boolean(liveMeta?.active && liveMeta.title);
  const currentTrack: Track | null = useMemo(() => {
    if (hasLiveMeta && liveMeta) {
      return {
        id: `live-${liveMeta.title}-${liveMeta.artist}`,
        title: liveMeta.title,
        artist: liveMeta.artist || 'YouTube Music',
        album: liveMeta.album || 'YouTube Music',
        duration: liveMeta.durSec || 0,
        src: '',
        coverUrl: liveMeta.coverUrl,
      };
    }
    return localCurrentTrack;
  }, [hasLiveMeta, liveMeta, localCurrentTrack]);

  const ytmBridgeConnected = Boolean(isLiveCapture && liveMeta?.bridgeConnected);
  const isCurrentTrackLiked = currentTrack
    ? ytmBridgeConnected && liveMeta
      ? liveMeta.liked
      : likedTrackIds.has(currentTrack.id)
    : false;

  const effectiveIsPlaying = isLiveCapture
    ? hasLiveMeta
      ? liveMeta?.status === 'Playing'
      : true
    : isPlaying;
  const effectiveCurrentTime = isLiveCapture
    ? hasLiveMeta
      ? liveClockTime
      : 0
    : currentTime;
  const effectiveDuration = isLiveCapture
    ? hasLiveMeta
      ? liveMeta?.durSec || 0
      : 0
    : duration || localCurrentTrack?.duration || 0;

  const isLiveCaptureRef = useRef(isLiveCapture);
  isLiveCaptureRef.current = isLiveCapture;
  const effectiveCurrentTimeRef = useRef(effectiveCurrentTime);
  effectiveCurrentTimeRef.current = effectiveCurrentTime;
  const effectiveDurationRef = useRef(effectiveDuration);
  effectiveDurationRef.current = effectiveDuration;
  const lastSeekAtRef = useRef<number>(0);

  const fetchNowPlaying = useCallback(async () => {
    try {
      const res = await fetch('/api/now-playing');
      if (!res.ok) return;
      const json = await res.json();
      if (json.ok) {
        const justSeeked = Date.now() - lastSeekAtRef.current < 700;
        const incomingPos = Number(json.posSec) || 0;
        setLiveMeta((prev) => ({
          active: Boolean(json.active),
          title: String(json.title || ''),
          artist: String(json.artist || ''),
          album: String(json.album || ''),
          app: String(json.app || ''),
          status: String(json.status || 'Stopped'),
          posSec: justSeeked && prev ? prev.posSec : incomingPos,
          durSec: Number(json.durSec) || 0,
          liked: Boolean(json.liked),
          bridgeConnected: Boolean(json.bridgeConnected),
          coverUrl: json.coverUrl || null,
          fetchedAt: justSeeked && prev ? prev.fetchedAt : Date.now(),
        }));
        if (!justSeeked) {
          setLiveClockTime(incomingPos);
        }
      }
    } catch {
      // ignore if local server offline
    }
  }, []);

  const clearStatus = useCallback(() => setStatusMessage(null), []);

  const resolveTrackSource = useCallback(async (track: Track): Promise<Track> => {
    if (track.src) return track;
    if (track.isDemo && track.demoKey) {
      const { url, duration: synthDur } = await ensureDemoTrackSrc(track.demoKey);
      const updated: Track = {
        ...track,
        src: url,
        duration: synthDur > 0 ? synthDur : track.duration,
      };
      setTracks((prev) => prev.map((t) => (t.id === track.id ? updated : t)));
      return updated;
    }
    return track;
  }, []);

  const playTrackAt = useCallback(
    async (index: number) => {
      const list = tracksRef.current;
      if (list.length === 0) return;
      const safeIndex = ((index % list.length) + list.length) % list.length;
      const target = list[safeIndex];

      setCurrentIndex(safeIndex);
      setCurrentTime(0);
      setDuration(target.duration || 0);
      setIsLoadingTrack(true);
      setStatusMessage(null);

      try {
        if (audioEngine.liveActive) {
          audioEngine.stopLiveCapture();
          setIsLiveCapture(false);
        }
        const resolved = await resolveTrackSource(target);
        if (!resolved.src) return;
        await audioEngine.loadAndPlay(resolved.src);
        setIsPlaying(true);
      } catch (err) {
        setIsPlaying(false);
        setStatusMessage(
          err instanceof Error ? err.message : 'Impossible de lire cette piste.',
        );
      } finally {
        setIsLoadingTrack(false);
      }
    },
    [resolveTrackSource],
  );

  const togglePlay = useCallback(async () => {
    if (isLiveCapture) {
      setLiveMeta((prev) =>
        prev
          ? {
              ...prev,
              status: prev.status === 'Playing' ? 'Paused' : 'Playing',
              fetchedAt: Date.now(),
            }
          : prev,
      );
      await sendSmtcControl('toggle');
      window.setTimeout(() => void fetchNowPlaying(), 300);
      return;
    }
    const list = tracksRef.current;
    if (list.length === 0) return;

    const el = audioEngine.element;
    if (isPlaying) {
      audioEngine.pause();
      setIsPlaying(false);
      return;
    }

    const active = list[currentIndexRef.current];
    if (!active) return;

    try {
      if (!active.src || !el.src) {
        await playTrackAt(currentIndexRef.current);
      } else {
        await audioEngine.play();
        setIsPlaying(true);
      }
    } catch (err) {
      setStatusMessage(
        err instanceof Error ? err.message : 'Lecture bloquée par le navigateur.',
      );
    }
  }, [fetchNowPlaying, isLiveCapture, isPlaying, playTrackAt]);

  const nextTrack = useCallback(async () => {
    if (isLiveCapture) {
      await sendSmtcControl('next');
      window.setTimeout(() => void fetchNowPlaying(), 350);
      return;
    }
    const list = tracksRef.current;
    if (list.length === 0) return;
    if (shuffleRef.current && list.length > 1) {
      let nextIdx = Math.floor(Math.random() * list.length);
      if (nextIdx === currentIndexRef.current) {
        nextIdx = (nextIdx + 1) % list.length;
      }
      await playTrackAt(nextIdx);
      return;
    }
    await playTrackAt((currentIndexRef.current + 1) % list.length);
  }, [fetchNowPlaying, isLiveCapture, playTrackAt]);

  const prevTrack = useCallback(async () => {
    if (isLiveCapture) {
      await sendSmtcControl('prev');
      window.setTimeout(() => void fetchNowPlaying(), 350);
      return;
    }
    const list = tracksRef.current;
    if (list.length === 0) return;
    if (audioEngine.element.currentTime > 3) {
      audioEngine.seek(0);
      setCurrentTime(0);
      return;
    }
    const prevIdx = (currentIndexRef.current - 1 + list.length) % list.length;
    await playTrackAt(prevIdx);
  }, [fetchNowPlaying, isLiveCapture, playTrackAt]);

  const seek = useCallback(
    (time: number) => {
      if (isLiveCaptureRef.current) {
        const dur = effectiveDurationRef.current;
        const target = Math.max(0, dur > 0 ? Math.min(dur, time) : time);
        lastSeekAtRef.current = Date.now();
        setLiveClockTime(target);
        setLiveMeta((prev) =>
          prev
            ? {
                ...prev,
                posSec: target,
                fetchedAt: Date.now(),
              }
            : prev,
        );
        void sendSmtcControl('seek', target);
        window.setTimeout(() => void fetchNowPlaying(), 750);
        return;
      }
      audioEngine.seek(time);
      setCurrentTime(time);
    },
    [fetchNowPlaying],
  );

  const setVolume = useCallback(
    (vol: number) => {
      const clamped = Math.max(0, Math.min(1, vol));
      setVolumeState(clamped);
      if (clamped > 0 && muted) setMuted(false);
      audioEngine.setVolume(clamped, clamped === 0);
    },
    [muted],
  );

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      audioEngine.setVolume(volume, next);
      return next;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeat = useCallback(() => {
    setRepeat((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const toggleLikeCurrentTrack = useCallback(async () => {
    const track = currentTrack;
    if (!track) return;

    const toggleLocalLike = () => {
      setLikedTrackIds((prev) => {
        const next = new Set(prev);
        if (next.has(track.id)) next.delete(track.id);
        else next.add(track.id);
        try {
          localStorage.setItem(LIKED_STORAGE_KEY, JSON.stringify([...next]));
        } catch {
          // ignore storage quota
        }
        return next;
      });
    };

    if (!isLiveCaptureRef.current) {
      toggleLocalLike();
      return;
    }

    try {
      const res = await fetch('/api/now-playing/like', { method: 'POST' });
      const json = await res.json();
      if (json.ok && json.bridgeConnected) {
        const nextLiked = Boolean(json.liked);
        setLiveMeta((prev) => (prev ? { ...prev, liked: nextLiked, bridgeConnected: true } : prev));
        setStatusMessage(
          nextLiked
            ? `Ajouté aux titres likés YouTube Music : ${track.title}`
            : `Retiré des titres likés YouTube Music : ${track.title}`,
        );
        return;
      }

      toggleLocalLike();
      setStatusMessage(
        json.error && json.bridgeConnected
          ? json.error
          : 'Liké localement · Charge tv-os/ytm-bridge-extension dans brave://extensions pour liker sur YouTube Music.',
      );
    } catch {
      toggleLocalLike();
      setStatusMessage('Liké localement · Serveur local requis pour synchroniser YouTube Music.');
    }
  }, [currentTrack]);

  const addLocalFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter(
        (f) => f.type.startsWith('audio/') || SUPPORTED_EXT.test(f.name),
      );
      if (files.length === 0) {
        setStatusMessage('Aucun fichier audio compatible détecté (MP3, WAV, OGG, FLAC, M4A).');
        return;
      }

      const newTracks: Track[] = [];
      for (const file of files) {
        const tags = await parseAudioTags(file);
        const src = URL.createObjectURL(file);
        newTracks.push({
          id: `local-${crypto.randomUUID()}`,
          title: tags.title,
          artist: tags.artist,
          album: tags.album,
          duration: 0,
          src,
          coverUrl: tags.coverUrl,
          fileName: file.name,
        });
      }

      const insertIndex = tracksRef.current.length;
      setTracks((prev) => [...prev, ...newTracks]);
      // Play the first newly added file right away
      setTimeout(() => {
        void playTrackAt(insertIndex);
      }, 20);
    },
    [playTrackAt],
  );

  const addAndPlayTrack = useCallback(
    (track: Track) => {
      const existingIdx = tracksRef.current.findIndex((t) => t.id === track.id);
      if (existingIdx >= 0) {
        void playTrackAt(existingIdx);
        return;
      }
      const insertIndex = tracksRef.current.length;
      setTracks((prev) => [...prev, track]);
      setTimeout(() => {
        void playTrackAt(insertIndex);
      }, 20);
    },
    [playTrackAt],
  );

  const removeTrack = useCallback((id: string) => {
    setTracks((prev) => {
      const idx = prev.findIndex((t) => t.id === id);
      if (idx === -1) return prev;
      const target = prev[idx];
      if (!target.isDemo) {
        if (target.src.startsWith('blob:')) URL.revokeObjectURL(target.src);
        if (target.coverUrl?.startsWith('blob:')) URL.revokeObjectURL(target.coverUrl);
      }
      const next = prev.filter((t) => t.id !== id);
      if (idx === currentIndexRef.current) {
        audioEngine.pause();
        setIsPlaying(false);
        setCurrentTime(0);
        setCurrentIndex(Math.max(0, Math.min(idx, next.length - 1)));
      } else if (idx < currentIndexRef.current) {
        setCurrentIndex((c) => Math.max(0, c - 1));
      }
      return next;
    });
  }, []);

  const startLiveCapture = useCallback(async () => {
    try {
      setStatusMessage(null);
      await audioEngine.startLiveCapture(() => {
        setIsLiveCapture(false);
      });
      setIsPlaying(false);
      setIsLiveCapture(true);
    } catch (err) {
      setIsLiveCapture(false);
      if (err instanceof Error && err.name === 'NotAllowedError') {
        setStatusMessage('Capture audio annulée.');
      } else {
        setStatusMessage(
          err instanceof Error
            ? err.message
            : "Capture audio impossible (coche 'Partager l'audio de l'onglet').",
        );
      }
    }
  }, []);

  const stopLiveCapture = useCallback(() => {
    audioEngine.stopLiveCapture();
    setIsLiveCapture(false);
    setLiveMeta(null);
    setLiveClockTime(0);
  }, []);

  // Poll Windows SMTC now-playing metadata while live capture is active
  useEffect(() => {
    if (!isLiveCapture) {
      setLiveMeta(null);
      setLiveClockTime(0);
      return;
    }
    void fetchNowPlaying();
    const pollId = window.setInterval(() => void fetchNowPlaying(), 1200);
    return () => window.clearInterval(pollId);
  }, [isLiveCapture, fetchNowPlaying]);

  // Smoothly interpolate live timeline between 1.2s SMTC polls
  useEffect(() => {
    if (!isLiveCapture || !liveMeta?.active || liveMeta.status !== 'Playing') return;
    const tickId = window.setInterval(() => {
      const elapsed = Math.max(0, (Date.now() - liveMeta.fetchedAt) / 1000);
      const next = liveMeta.posSec + elapsed;
      setLiveClockTime(liveMeta.durSec > 0 ? Math.min(liveMeta.durSec, next) : next);
    }, 250);
    return () => window.clearInterval(tickId);
  }, [isLiveCapture, liveMeta]);

  // Wire HTMLAudioElement events once
  useEffect(() => {
    const el = audioEngine.element;
    audioEngine.setVolume(volume, muted);

    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime || 0);
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
        const active = tracksRef.current[currentIndexRef.current];
        if (active && active.duration === 0) {
          setTracks((prev) =>
            prev.map((t, i) =>
              i === currentIndexRef.current ? { ...t, duration: el.duration } : t,
            ),
          );
        }
      }
    };
    const onEnded = () => {
      const rep = repeatRef.current;
      const list = tracksRef.current;
      if (rep === 'one') {
        audioEngine.seek(0);
        void audioEngine.play();
        return;
      }
      if (rep === 'all' || currentIndexRef.current < list.length - 1) {
        void nextTrack();
      } else {
        setIsPlaying(false);
      }
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('loadedmetadata', onLoadedMetadata);
    el.addEventListener('ended', onEnded);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);

    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('loadedmetadata', onLoadedMetadata);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
    };
  }, [nextTrack]);

  // Global keyboard shortcuts (Space, Arrows, N/P, F)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        void togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        seek((effectiveCurrentTimeRef.current || 0) + 5);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        seek((effectiveCurrentTimeRef.current || 0) - 5);
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        setVolume(volume + 0.06);
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        setVolume(volume - 0.06);
      } else if (e.key.toLowerCase() === 'n') {
        void nextTrack();
      } else if (e.key.toLowerCase() === 'p') {
        void prevTrack();
      } else if (e.key.toLowerCase() === 'l') {
        void toggleLikeCurrentTrack();
      } else if (e.key.toLowerCase() === 'f') {
        if (!document.fullscreenElement) {
          void document.documentElement.requestFullscreen().catch(() => {});
        } else {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [nextTrack, prevTrack, seek, setVolume, toggleLikeCurrentTrack, togglePlay, volume]);

  // Update Media Session metadata for OS / TV integration (disabled during Live Capture so we never steal SMTC focus)
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    if (isLiveCapture) {
      navigator.mediaSession.metadata = null;
      return;
    }
    if (!localCurrentTrack) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: localCurrentTrack.title,
      artist: localCurrentTrack.artist,
      album: localCurrentTrack.album,
      artwork: localCurrentTrack.coverUrl ? [{ src: localCurrentTrack.coverUrl }] : [],
    });
    navigator.mediaSession.setActionHandler('play', () => void togglePlay());
    navigator.mediaSession.setActionHandler('pause', () => void togglePlay());
    navigator.mediaSession.setActionHandler('nexttrack', () => void nextTrack());
    navigator.mediaSession.setActionHandler('previoustrack', () => void prevTrack());
  }, [localCurrentTrack, isLiveCapture, nextTrack, prevTrack, togglePlay]);

  const value = useMemo<MusicPlayerContextValue>(
    () => ({
      tracks,
      currentIndex,
      currentTrack,
      isPlaying: effectiveIsPlaying,
      isLoadingTrack,
      currentTime: effectiveCurrentTime,
      duration: effectiveDuration,
      volume,
      muted,
      shuffle,
      repeat,
      isLiveCapture,
      isCurrentTrackLiked,
      ytmBridgeConnected,
      statusMessage,
      playTrackAt,
      togglePlay,
      nextTrack,
      prevTrack,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      toggleLikeCurrentTrack,
      addLocalFiles,
      addAndPlayTrack,
      removeTrack,
      startLiveCapture,
      stopLiveCapture,
      clearStatus,
    }),
    [
      tracks,
      currentIndex,
      currentTrack,
      effectiveIsPlaying,
      isLoadingTrack,
      effectiveCurrentTime,
      effectiveDuration,
      volume,
      muted,
      shuffle,
      repeat,
      isLiveCapture,
      isCurrentTrackLiked,
      ytmBridgeConnected,
      statusMessage,
      playTrackAt,
      togglePlay,
      nextTrack,
      prevTrack,
      seek,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeat,
      toggleLikeCurrentTrack,
      addLocalFiles,
      addAndPlayTrack,
      removeTrack,
      startLiveCapture,
      stopLiveCapture,
      clearStatus,
    ],
  );

  return (
    <MusicPlayerContext.Provider value={value}>{children}</MusicPlayerContext.Provider>
  );
}

export function useAudioPlayer(): MusicPlayerContextValue {
  const ctx = useContext(MusicPlayerContext);
  if (!ctx) {
    throw new Error('useAudioPlayer must be used within MusicPlayerProvider');
  }
  return ctx;
}
