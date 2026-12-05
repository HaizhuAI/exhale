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
import { engine } from './engine';
import {
  buildFallbackManifest,
  clearAllAdminBlobs,
  clearAdminDraftManifest,
  deleteAdminBlob,
  fetchOfficialManifest,
  getAdminBlob,
  loadAdminDraftManifest,
  saveAdminBlob,
  saveAdminDraftManifest,
  type ManifestTrack,
  type PlaylistManifest,
} from './playlistStore';
import { GENERATIVE_TRACKS, type TrackController } from './tracks';

export interface PlayerTrack extends ManifestTrack {
  isExternalStream: boolean;
}

export type LoopMode = 'list' | 'single';

export interface AdminTrackInput {
  name: string;
  en: string;
  moodLabel: string;
  desc: string;
  hue: number;
  cover?: string;
}

interface PlayerContextValue {
  tracks: PlayerTrack[];
  allManifestTracks: ManifestTrack[];
  currentTrack: PlayerTrack;
  isPlaying: boolean;
  volume: number;
  muted: boolean;
  elapsedSeconds: number;
  currentTime: number;
  duration: number;
  loopMode: LoopMode;
  controllerOpen: boolean;
  isExternalUrlActive: boolean;
  isAdmin: boolean;
  hasAdminDraft: boolean;
  officialManifest: PlaylistManifest;
  activeManifest: PlaylistManifest;
  statusError: string | null;
  setControllerOpen: (open: boolean) => void;
  toggleController: () => void;
  toggleLoopMode: () => void;
  seekTo: (seconds: number) => void;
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
  authenticateAdmin: (passcode: string) => boolean;
  logoutAdmin: () => void;
  updateAdminManifest: (next: PlaylistManifest) => void;
  addAdminFileTrack: (file: File, meta: AdminTrackInput) => Promise<void>;
  addAdminUrlTrack: (url: string, meta: AdminTrackInput) => void;
  removeAdminTrack: (id: string) => Promise<void>;
  resetAdminDraft: () => Promise<void>;
  applyPublishedManifest: (published: PlaylistManifest) => Promise<void>;
}

const VOLUME_KEY = 'exhale.volume.v1';
const LAST_TRACK_KEY = 'exhale.lastTrack.v1';
const LOOP_MODE_KEY = 'exhale.loopMode.v1';
const ADMIN_SESSION_KEY = 'exhale.adminAuth.v1';
const GEN_AUTO_ADVANCE_MS = 4 * 60 * 1000;

const ADMIN_PASSCODE =
  (import.meta.env.VITE_ADMIN_PASSCODE as string | undefined)?.trim() || 'exhale-admin';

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

function readSavedLoopMode(): LoopMode {
  try {
    return localStorage.getItem(LOOP_MODE_KEY) === 'single' ? 'single' : 'list';
  } catch {
    return 'list';
  }
}

function readAdminSession(): boolean {
  try {
    return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function resolveAudioSrc(src: string | undefined): { url: string; external: boolean; idbId?: string } {
  if (!src) return { url: '', external: false };
  if (src.startsWith('idb:')) {
    return { url: '', external: false, idbId: src.slice(4) };
  }
  if (/^https?:\/\//i.test(src)) {
    try {
      const parsed = new URL(src);
      const isSameOrigin = parsed.origin === window.location.origin;
      return { url: src, external: !isSameOrigin };
    } catch {
      return { url: src, external: true };
    }
  }
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const cleanRel = src.replace(/^\.?\//, '');
  return { url: `${normalizedBase}${cleanRel}`, external: false };
}

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [officialManifest, setOfficialManifest] = useState<PlaylistManifest>(() =>
    buildFallbackManifest(),
  );
  const [adminDraft, setAdminDraft] = useState<PlaylistManifest | null>(() =>
    loadAdminDraftManifest(),
  );
  const [isAdmin, setIsAdmin] = useState<boolean>(readAdminSession);

  const [currentId, setCurrentId] = useState<string>(readSavedTrackId);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolumeState] = useState<number>(readSavedVolume);
  const [muted, setMuted] = useState(false);
  const [loopMode, setLoopMode] = useState<LoopMode>(readSavedLoopMode);
  const [controllerOpen, setControllerOpen] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [statusError, setStatusError] = useState<string | null>(null);

  const genControllerRef = useRef<TrackController | null>(null);
  const blobAudioRef = useRef<HTMLAudioElement | null>(null);
  const urlAudioRef = useRef<HTMLAudioElement | null>(null);
  const blobMediaConnectedRef = useRef(false);
  const blobObjectUrlRef = useRef<string | null>(null);
  const playTokenRef = useRef(0);
  const nextRef = useRef<() => Promise<void>>(async () => {});
  const loopModeRef = useRef<LoopMode>(loopMode);
  loopModeRef.current = loopMode;

  // Fetch curated official playlist.json on mount
  useEffect(() => {
    let mounted = true;
    fetchOfficialManifest().then((manifest) => {
      if (mounted) setOfficialManifest(manifest);
    });
    return () => {
      mounted = false;
    };
  }, []);

  const activeManifest = useMemo(() => {
    return isAdmin && adminDraft ? adminDraft : officialManifest;
  }, [isAdmin, adminDraft, officialManifest]);

  const tracks: PlayerTrack[] = useMemo(() => {
    const enabled = activeManifest.tracks.filter((t) => t.enabled !== false);
    const list = enabled.length > 0 ? enabled : activeManifest.tracks;
    return list.map((t) => {
      const resolved = resolveAudioSrc(t.src);
      return {
        ...t,
        isExternalStream: t.kind === 'audio' && resolved.external,
      };
    });
  }, [activeManifest]);

  const currentTrack = useMemo(() => {
    return tracks.find((t) => t.id === currentId) || tracks[0];
  }, [tracks, currentId]);

  // Sync subtle accent hue from current active soundscape track
  useEffect(() => {
    document.documentElement.style.setProperty('--accent-h', String(currentTrack.hue));
  }, [currentTrack.hue]);

  useEffect(() => {
    try {
      localStorage.setItem(LAST_TRACK_KEY, currentTrack.id);
    } catch {
      // ignore
    }
  }, [currentTrack.id]);

  useEffect(() => {
    try {
      localStorage.setItem(LOOP_MODE_KEY, loopMode);
    } catch {
      // ignore
    }
  }, [loopMode]);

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

  const attachAudioListeners = useCallback((el: HTMLAudioElement) => {
    el.addEventListener('timeupdate', () => {
      setCurrentTime(el.currentTime || 0);
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
    });
    el.addEventListener('loadedmetadata', () => {
      setDuration(Number.isFinite(el.duration) ? el.duration : 0);
    });
    el.addEventListener('ended', () => {
      if (loopModeRef.current === 'single') {
        el.currentTime = 0;
        void el.play().catch(() => {});
      } else {
        void nextRef.current();
      }
    });
  }, []);

  const ensureBlobAudio = useCallback(() => {
    if (!blobAudioRef.current) {
      const el = document.createElement('audio');
      el.preload = 'auto';
      attachAudioListeners(el);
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
  }, [attachAudioListeners]);

  const ensureUrlAudio = useCallback(() => {
    if (!urlAudioRef.current) {
      const el = document.createElement('audio');
      el.preload = 'auto';
      attachAudioListeners(el);
      urlAudioRef.current = el;
    }
    urlAudioRef.current.volume = muted ? 0 : volume;
    return urlAudioRef.current;
  }, [attachAudioListeners, muted, volume]);

  const startTrack = useCallback(
    async (track: PlayerTrack, introFade = false) => {
      const token = ++playTokenRef.current;
      setStatusError(null);
      setCurrentTime(0);
      setDuration(0);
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

      // Stop generative before switching to audio file/stream
      if (genControllerRef.current) {
        genControllerRef.current.stop(1.0);
        genControllerRef.current = null;
      }

      const resolved = resolveAudioSrc(track.src);

      if (resolved.idbId) {
        if (urlAudioRef.current) urlAudioRef.current.pause();
        const blobRec = await getAdminBlob(resolved.idbId);
        if (token !== playTokenRef.current) return;
        if (!blobRec) {
          setStatusError('未找到该草稿音轨的本地文件缓存，请重新选择音频。');
          setIsPlaying(false);
          return;
        }
        const el = ensureBlobAudio();
        if (blobObjectUrlRef.current) {
          URL.revokeObjectURL(blobObjectUrlRef.current);
        }
        const objUrl = URL.createObjectURL(blobRec.blob);
        blobObjectUrlRef.current = objUrl;
        el.src = objUrl;
        try {
          await el.play();
          if (token === playTokenRef.current) setIsPlaying(true);
        } catch {
          if (token === playTokenRef.current) {
            setStatusError('音频预览播放失败，请检查文件格式。');
            setIsPlaying(false);
          }
        }
        return;
      }

      if (!resolved.external && resolved.url) {
        // Same-origin audio file in public/audio/ -> route through Web Audio for live visualizer
        if (urlAudioRef.current) urlAudioRef.current.pause();
        const el = ensureBlobAudio();
        el.src = resolved.url;
        try {
          await el.play();
          if (token === playTokenRef.current) setIsPlaying(true);
        } catch {
          if (token === playTokenRef.current) {
            setStatusError('音频文件加载失败，请确认音频路径是否存在。');
            setIsPlaying(false);
          }
        }
        return;
      }

      if (resolved.url) {
        if (blobAudioRef.current) blobAudioRef.current.pause();
        const el = ensureUrlAudio();
        el.src = resolved.url;
        el.volume = muted ? 0 : volume;
        try {
          await el.play();
          if (token === playTokenRef.current) setIsPlaying(true);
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

  const seekTo = useCallback(
    (seconds: number) => {
      if (currentTrack.kind !== 'audio') return;
      const el = currentTrack.isExternalStream ? urlAudioRef.current : blobAudioRef.current;
      if (el && Number.isFinite(el.duration)) {
        el.currentTime = Math.max(0, Math.min(el.duration, seconds));
        setCurrentTime(el.currentTime);
      }
    },
    [currentTrack.isExternalStream, currentTrack.kind],
  );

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

  const toggleLoopMode = useCallback(() => {
    setLoopMode((m) => (m === 'list' ? 'single' : 'list'));
  }, []);

  const toggleController = useCallback(() => {
    setControllerOpen((o) => !o);
  }, []);

  // Admin auth & playlist management
  const authenticateAdmin = useCallback((passcode: string) => {
    if (passcode.trim() === ADMIN_PASSCODE) {
      setIsAdmin(true);
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      } catch {
        // ignore
      }
      return true;
    }
    return false;
  }, []);

  const logoutAdmin = useCallback(() => {
    setIsAdmin(false);
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // ignore
    }
  }, []);

  const updateAdminManifest = useCallback((nextManifest: PlaylistManifest) => {
    const updated: PlaylistManifest = {
      ...nextManifest,
      updatedAt: new Date().toISOString(),
    };
    setAdminDraft(updated);
    saveAdminDraftManifest(updated);
  }, []);

  const addAdminFileTrack = useCallback(
    async (file: File, meta: AdminTrackInput) => {
      const id = `track-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      await saveAdminBlob(id, file);
      const baseManifest = adminDraft || officialManifest;
      const newTrack: ManifestTrack = {
        id,
        kind: 'audio',
        name: meta.name.trim() || file.name.replace(/\.[^/.]+$/, ''),
        en: meta.en.trim() || 'Curated Audio',
        moodLabel: meta.moodLabel.trim() || '精选',
        hue: meta.hue,
        desc: meta.desc.trim() || `管理员上传 · ${(file.size / (1024 * 1024)).toFixed(1)} MB`,
        src: `idb:${id}`,
        cover: meta.cover?.trim() || undefined,
        enabled: true,
      };
      updateAdminManifest({
        ...baseManifest,
        tracks: [...baseManifest.tracks, newTrack],
      });
    },
    [adminDraft, officialManifest, updateAdminManifest],
  );

  const addAdminUrlTrack = useCallback(
    (url: string, meta: AdminTrackInput) => {
      const id = `track-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const baseManifest = adminDraft || officialManifest;
      const newTrack: ManifestTrack = {
        id,
        kind: 'audio',
        name: meta.name.trim() || '外部音频',
        en: meta.en.trim() || 'Audio Stream',
        moodLabel: meta.moodLabel.trim() || '精选',
        hue: meta.hue,
        desc: meta.desc.trim() || '管理员配置音频直链',
        src: url.trim(),
        cover: meta.cover?.trim() || undefined,
        enabled: true,
      };
      updateAdminManifest({
        ...baseManifest,
        tracks: [...baseManifest.tracks, newTrack],
      });
    },
    [adminDraft, officialManifest, updateAdminManifest],
  );

  const removeAdminTrack = useCallback(
    async (id: string) => {
      if (currentTrack.id === id) {
        pause();
        setCurrentId('dusk');
      }
      await deleteAdminBlob(id);
      const baseManifest = adminDraft || officialManifest;
      updateAdminManifest({
        ...baseManifest,
        tracks: baseManifest.tracks.filter((t) => t.id !== id),
      });
    },
    [adminDraft, currentTrack.id, officialManifest, pause, updateAdminManifest],
  );

  const resetAdminDraft = useCallback(async () => {
    clearAdminDraftManifest();
    await clearAllAdminBlobs();
    setAdminDraft(null);
  }, []);

  const applyPublishedManifest = useCallback(async (published: PlaylistManifest) => {
    setOfficialManifest(published);
    clearAdminDraftManifest();
    await clearAllAdminBlobs();
    setAdminDraft(null);
  }, []);

  useEffect(() => {
    nextRef.current = next;
  }, [next]);

  // Auto-advance generative tracks every 4 minutes unless loopMode is single
  useEffect(() => {
    if (!isPlaying || currentTrack.kind !== 'generative' || loopMode === 'single') return;
    const timer = window.setTimeout(() => {
      void next();
    }, GEN_AUTO_ADVANCE_MS);
    return () => window.clearTimeout(timer);
  }, [isPlaying, currentTrack.id, currentTrack.kind, loopMode, next]);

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
        album: `${currentTrack.moodLabel}声景歌单`,
      });
      navigator.mediaSession.setActionHandler('play', () => void play());
      navigator.mediaSession.setActionHandler('pause', () => pause());
      navigator.mediaSession.setActionHandler('nexttrack', () => void next());
      navigator.mediaSession.setActionHandler('previoustrack', () => void prev());
    } catch {
      // ignore unsupported mediaSession actions
    }
  }, [currentTrack, play, pause, next, prev]);

  // Global keyboard shortcuts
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
    allManifestTracks: activeManifest.tracks,
    currentTrack,
    isPlaying,
    volume,
    muted,
    elapsedSeconds,
    currentTime,
    duration,
    loopMode,
    controllerOpen,
    isExternalUrlActive: isPlaying && currentTrack.isExternalStream,
    isAdmin,
    hasAdminDraft: Boolean(adminDraft),
    officialManifest,
    activeManifest,
    statusError,
    setControllerOpen,
    toggleController,
    toggleLoopMode,
    seekTo,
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
    authenticateAdmin,
    logoutAdmin,
    updateAdminManifest,
    addAdminFileTrack,
    addAdminUrlTrack,
    removeAdminTrack,
    resetAdminDraft,
    applyPublishedManifest,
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
