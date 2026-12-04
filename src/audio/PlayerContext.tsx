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
import {
  addUrlTrack,
  deleteUploadedTrack,
  deleteUrlTrack,
  listUploadedTracks,
  listUrlTracks,
  saveUploadedTrack,
  type UploadedTrackRecord,
  type UrlTrackRecord,
} from './custom';
import { engine } from './engine';
import { GENERATIVE_TRACKS, type TrackController } from './tracks';

export interface PlayerTrack {
  id: string;
  name: string;
  en: string;
  moodLabel: string;
  hue: number;
  kind: 'generative' | 'blob' | 'url';
  desc: string;
  blob?: Blob;
  url?: string;
}

interface PlayerContextValue {
  tracks: PlayerTrack[];
  currentTrack: PlayerTrack;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  elapsedSeconds: number;
  isExternalUrlActive: boolean;
  enterWithAudio: (preferredTrackId?: string) => Promise<void>;
  enterMuted: () => void;
  play: () => Promise<void>;
  pause: () => void;
  toggle: () => Promise<void>;
  next: () => Promise<void>;
  prev: () => Promise<void>;
  selectTrack: (id: string) => Promise<void>;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  addFiles: (files: FileList | File[]) => Promise<number>;
  addUrl: (url: string, name?: string) => void;
  removeCustomTrack: (id: string) => Promise<void>;
  statusError: string | null;
}

const VOLUME_KEY = 'exhale.volume.v1';
const LAST_TRACK_KEY = 'exhale.lastTrack.v1';
const GEN_AUTO_ADVANCE_MS = 4 * 60 * 1000;

const PlayerContext = createContext<PlayerContextValue | null>(null);

function readSavedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    if (raw !== null) {
      const n = Number(raw);
      if (!Number.isNaN(n) && n >= 0 && n <= 1) return n;
    }
  } catch {
    // ignore
  }
  return 0.72;
}

function readSavedTrackId(): string {
  try {
    return localStorage.getItem(LAST_TRACK_KEY) || 'dusk';
  } catch {
    return 'dusk';
  }
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [uploaded, setUploaded] = useState<UploadedTrackRecord[]>([]);
  const [urlRecords, setUrlRecords] = useState<UrlTrackRecord[]>(() => listUrlTracks());
  const [currentId, setCurrentId] = useState<string>(readSavedTrackId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState<number>(readSavedVolume);
  const [muted, setMuted] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [statusError, setStatusError] = useState<string | null>(null);

  const genControllerRef = useRef<TrackController | null>(null);
  const blobAudioRef = useRef<HTMLAudioElement | null>(null);
  const urlAudioRef = useRef<HTMLAudioElement | null>(null);
  const blobMediaConnectedRef = useRef(false);
  const blobObjectUrlRef = useRef<string | null>(null);
  const playTokenRef = useRef(0);
  const nextRef = useRef<() => Promise<void>>(async () => {});

  // Load persisted IndexedDB tracks on mount
  useEffect(() => {
    let mounted = true;
    listUploadedTracks().then((rows) => {
      if (mounted) setUploaded(rows);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const tracks: PlayerTrack[] = useMemo(() => {
    const gen: PlayerTrack[] = GENERATIVE_TRACKS.map((t) => ({
      id: t.id,
      name: t.name,
      en: t.en,
      moodLabel: t.moodLabel,
      hue: t.hue,
      kind: 'generative',
      desc: t.desc,
    }));

    const blobs: PlayerTrack[] = uploaded.map((u) => ({
      id: u.id,
      name: u.name,
      en: 'Local File',
      moodLabel: '自定义',
      hue: 190,
      kind: 'blob',
      desc: `本地音频 · ${(u.size / (1024 * 1024)).toFixed(1)} MB`,
      blob: u.blob,
    }));

    const urls: PlayerTrack[] = urlRecords.map((u) => ({
      id: u.id,
      name: u.name,
      en: 'Stream URL',
      moodLabel: '直链',
      hue: 215,
      kind: 'url',
      desc: '外部直链音频',
      url: u.url,
    }));

    return [...gen, ...blobs, ...urls];
  }, [uploaded, urlRecords]);

  const currentTrack = useMemo(() => {
    return tracks.find((t) => t.id === currentId) || tracks[0];
  }, [tracks, currentId]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_TRACK_KEY, currentTrack.id);
    } catch {
      // ignore
    }
  }, [currentTrack.id]);

  useEffect(() => {
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      // ignore
    }
    engine.setVolume(volume, muted);
    if (urlAudioRef.current) {
      urlAudioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  const stopAllPlayback = useCallback((fadeSec = 0.6) => {
    if (genControllerRef.current) {
      genControllerRef.current.stop(fadeSec);
      genControllerRef.current = null;
    }
    if (blobAudioRef.current) {
      blobAudioRef.current.pause();
    }
    if (urlAudioRef.current) {
      urlAudioRef.current.pause();
    }
  }, []);

  const ensureBlobAudio = useCallback(() => {
    if (!blobAudioRef.current) {
      const el = document.createElement('audio');
      el.preload = 'auto';
      el.addEventListener('ended', () => {
        void nextRef.current();
      });
      blobAudioRef.current = el;
    }
    if (!blobMediaConnectedRef.current && engine.ctx && engine.musicBus) {
      try {
        const src = engine.ctx.createMediaElementSource(blobAudioRef.current);
        src.connect(engine.musicBus);
        blobMediaConnectedRef.current = true;
      } catch {
        // ignore if already connected
      }
    }
    return blobAudioRef.current;
  }, []);

  const ensureUrlAudio = useCallback(() => {
    if (!urlAudioRef.current) {
      const el = document.createElement('audio');
      el.preload = 'auto';
      el.addEventListener('ended', () => {
        void nextRef.current();
      });
      urlAudioRef.current = el;
    }
    urlAudioRef.current.volume = muted ? 0 : volume;
    return urlAudioRef.current;
  }, [muted, volume]);

  const startTrack = useCallback(
    async (track: PlayerTrack, introFade = false) => {
      const token = ++playTokenRef.current;
      setStatusError(null);
      await engine.unlock();
      if (token !== playTokenRef.current) return;

      if (introFade && engine.ctx && engine.master) {
        const now = engine.ctx.currentTime;
        const target = muted ? 0 : volume;
        engine.master.gain.cancelScheduledValues(now);
        engine.master.gain.setValueAtTime(0.0001, now);
        engine.master.gain.linearRampToValueAtTime(target, now + 3.0);
      }

      if (track.kind === 'generative') {
        if (blobAudioRef.current) blobAudioRef.current.pause();
        if (urlAudioRef.current) urlAudioRef.current.pause();
        if (genControllerRef.current) {
          genControllerRef.current.stop(2.0);
          genControllerRef.current = null;
        }
        const def = GENERATIVE_TRACKS.find((g) => g.id === track.id) || GENERATIVE_TRACKS[0];
        if (engine.ctx && engine.musicBus) {
          genControllerRef.current = def.start(engine.ctx, engine.musicBus, engine.reverb);
          setIsPlaying(true);
        }
        return;
      }

      // Stop generative before switching to file/url
      if (genControllerRef.current) {
        genControllerRef.current.stop(1.0);
        genControllerRef.current = null;
      }

      if (track.kind === 'blob' && track.blob) {
        if (urlAudioRef.current) urlAudioRef.current.pause();
        const el = ensureBlobAudio();
        if (blobObjectUrlRef.current) {
          URL.revokeObjectURL(blobObjectUrlRef.current);
        }
        const objUrl = URL.createObjectURL(track.blob);
        blobObjectUrlRef.current = objUrl;
        el.src = objUrl;
        try {
          await el.play();
          if (token === playTokenRef.current) {
            setIsPlaying(true);
          }
        } catch {
          if (token === playTokenRef.current) {
            setStatusError('本地音频播放失败，请尝试重新选择文件。');
            setIsPlaying(false);
          }
        }
        return;
      }

      if (track.kind === 'url' && track.url) {
        if (blobAudioRef.current) blobAudioRef.current.pause();
        const el = ensureUrlAudio();
        el.src = track.url;
        el.volume = muted ? 0 : volume;
        try {
          await el.play();
          if (token === playTokenRef.current) {
            setIsPlaying(true);
          }
        } catch {
          if (token === playTokenRef.current) {
            setStatusError('外链音频无法加载或被跨域策略阻止，请确认链接可直接访问。');
            setIsPlaying(false);
          }
        }
      }
    },
    [ensureBlobAudio, ensureUrlAudio, muted, volume],
  );

  const play = useCallback(async () => {
    await startTrack(currentTrack, false);
  }, [currentTrack, startTrack]);

  const pause = useCallback(() => {
    playTokenRef.current++;
    stopAllPlayback(0.5);
    setIsPlaying(false);
  }, [stopAllPlayback]);

  const toggle = useCallback(async () => {
    if (isPlaying) {
      pause();
    } else {
      await play();
    }
  }, [isPlaying, pause, play]);

  const selectTrack = useCallback(
    async (id: string) => {
      const target = tracks.find((t) => t.id === id);
      if (!target) return;
      setCurrentId(target.id);
      await startTrack(target, false);
    },
    [startTrack, tracks],
  );

  const next = useCallback(async () => {
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const nextTrack = tracks[(idx + 1) % tracks.length];
    setCurrentId(nextTrack.id);
    await startTrack(nextTrack, false);
  }, [currentTrack.id, startTrack, tracks]);

  const prev = useCallback(async () => {
    const idx = tracks.findIndex((t) => t.id === currentTrack.id);
    const prevTrack = tracks[(idx - 1 + tracks.length) % tracks.length];
    setCurrentId(prevTrack.id);
    await startTrack(prevTrack, false);
  }, [currentTrack.id, startTrack, tracks]);

  const enterWithAudio = useCallback(
    async (preferredTrackId?: string) => {
      const targetId = preferredTrackId || currentTrack.id;
      const target = tracks.find((t) => t.id === targetId) || tracks[0];
      setCurrentId(target.id);
      await startTrack(target, true);
    },
    [currentTrack.id, startTrack, tracks],
  );

  const enterMuted = useCallback(() => {
    stopAllPlayback(0.2);
    setIsPlaying(false);
  }, [stopAllPlayback]);

  const setVolume = useCallback((v: number) => {
    const clamped = Math.max(0, Math.min(1, v));
    setVolumeState(clamped);
    if (clamped > 0) setMuted(false);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((m) => !m);
  }, []);

  const addFiles = useCallback(async (files: FileList | File[]) => {
    const arr = Array.from(files).filter((f) => f.type.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(f.name));
    if (arr.length === 0) return 0;
    const saved: UploadedTrackRecord[] = [];
    for (const file of arr) {
      const rec = await saveUploadedTrack(file);
      saved.push(rec);
    }
    setUploaded((prevList) => [...saved, ...prevList]);
    return saved.length;
  }, []);

  const addUrl = useCallback((url: string, name?: string) => {
    const rec = addUrlTrack(url, name);
    setUrlRecords((prevList) => [rec, ...prevList]);
  }, []);

  const removeCustomTrack = useCallback(
    async (id: string) => {
      if (currentTrack.id === id) {
        pause();
        setCurrentId('dusk');
      }
      if (id.startsWith('blob-')) {
        await deleteUploadedTrack(id);
        setUploaded((prevList) => prevList.filter((t) => t.id !== id));
      } else if (id.startsWith('url-')) {
        deleteUrlTrack(id);
        setUrlRecords((prevList) => prevList.filter((t) => t.id !== id));
      }
    },
    [currentTrack.id, pause],
  );

  // Keep latest next() callback in ref for element ended handlers
  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  // Auto-advance generative tracks every 4 minutes
  useEffect(() => {
    if (!isPlaying || currentTrack.kind !== 'generative') return;
    const timer = window.setTimeout(() => {
      void next();
    }, GEN_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentTrack.id, currentTrack.kind, next]);

  // Listening duration timer
  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [isPlaying]);

  // Media Session metadata & controls
  useEffect(() => {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${currentTrack.name} · ${currentTrack.en}`,
        artist: 'EXHALE · 呼出',
        album: `${currentTrack.moodLabel}氛围歌单`,
      });
      navigator.mediaSession.setActionHandler('play', () => void play());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => void next());
      navigator.mediaSession.setActionHandler('previoustrack', () => void prev());
    } catch {
      // ignore unsupported mediaSession actions
    }
  }, [currentTrack, play, pause, next, prev]);

  // Global keyboard shortcuts (Space, ArrowLeft, ArrowRight, M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }
      if (e.code === 'Space' && document.body.dataset.gameSpace !== 'true') {
        e.preventDefault();
        void toggle();
      } else if (e.code === 'ArrowRight') {
        void next();
      } else if (e.code === 'ArrowLeft') {
        void prev();
      } else if (e.key === 'm' || e.key === 'M') {
        toggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [toggle, next, prev, toggleMute]);

  // Cleanup object URLs & nodes on unmount
  useEffect(() => {
    return () => {
      stopAllPlayback(0.1);
      if (blobObjectUrlRef.current) {
        URL.revokeObjectURL(blobObjectUrlRef.current);
      }
    };
  }, [stopAllPlayback]);

  const value: PlayerContextValue = {
    tracks,
    currentTrack,
    isPlaying,
    volume,
    muted,
    elapsedSeconds,
    isExternalUrlActive: isPlaying && currentTrack.kind === 'url',
    enterWithAudio,
    enterMuted,
    play,
    pause,
    toggle,
    next,
    prev,
    selectTrack,
    setVolume,
    toggleMute,
    addFiles,
    addUrl,
    removeCustomTrack,
    statusError,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within PlayerProvider');
  }
  return ctx;
}
