import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  FastForward,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Rewind,
  Volume1,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePlayer } from '../../audio/PlayerContext';
import { resolveCoverUrl, TrackCover } from './TrackCover';
import { Visualizer } from './Visualizer';
import './FloatingPlayer.css';

function formatClock(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function FloatingPlayer() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    volume,
    muted,
    elapsedSeconds,
    currentTime,
    duration,
    loopMode,
    controllerOpen,
    isExternalUrlActive,
    setControllerOpen,
    toggleController,
    toggleLoopMode,
    seekTo,
    toggle,
    next,
    prev,
    selectTrack,
    setVolume,
    toggleMute,
  } = usePlayer();

  const [showQueue, setShowQueue] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!controllerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const root = rootRef.current;
      const target = e.target as HTMLElement | null;
      if (!root) return;
      if (target?.closest('[data-player-trigger="true"]')) return;
      if (!root.contains(target)) {
        setControllerOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setControllerOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [controllerOpen, setControllerOpen]);

  const effectiveVol = muted ? 0 : volume;
  const hasRealTimeline = currentTrack.kind === 'audio' && duration > 0;
  const progressPct = hasRealTimeline ? Math.min(100, (currentTime / duration) * 100) : 0;
  const volPct = Math.round(effectiveVol * 100);
  const ambientSrc = resolveCoverUrl(currentTrack.cover, currentTrack.id);

  return (
    <div
      ref={rootRef}
      className="ios-floating-root"
      style={{ '--disc-h': currentTrack.hue } as CSSProperties}
    >
      <AnimatePresence mode="wait">
        {!controllerOpen ? (
          <motion.div
            key="ios-fab"
            className="ios-fab-wrap"
            initial={{ opacity: 0, scale: 0.85 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.85 }}
            transition={{ duration: 0.18 }}
          >
            <div className="ios-fab-tip">
              {currentTrack.name} · {currentTrack.en}
            </div>
            <button
              type="button"
              className={`ios-fab beam-orb ${isPlaying ? 'is-live' : ''}`}
              onClick={toggleController}
              aria-label="展开音乐控制器"
              data-cursor="hover"
            >
              <img className="ios-fab-bg" src={ambientSrc} alt="" aria-hidden="true" />
              {isPlaying ? (
                <span className="ios-fab-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                <Play
                  size={16}
                  fill="currentColor"
                  strokeWidth={0}
                  style={{ position: 'relative', zIndex: 2, marginLeft: 2 }}
                />
              )}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="ios-card"
            className="ios-player-card beam-frame"
            role="dialog"
            aria-label="iOS 悬浮音乐控制器"
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 18 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
            <img className="ios-card-ambient" src={ambientSrc} alt="" aria-hidden="true" />

            <div className="ios-card-inner">
              <div className="ios-card-topbar">
                <span className="ios-live-pill" style={{ marginTop: 0 }}>
                  <span className="ios-live-dot" />
                  <span>{isPlaying ? 'PLAYING' : 'PAUSED'}</span>
                </span>
                <span className="ios-grabber" aria-hidden="true" />
                <button
                  type="button"
                  className="ios-collapse-btn"
                  onClick={() => setControllerOpen(false)}
                  aria-label="收起音乐控制器"
                  data-cursor="hover"
                >
                  <ChevronDown size={15} strokeWidth={1.9} />
                </button>
              </div>

              <div className="ios-now-head">
                <TrackCover track={currentTrack} size={64} radius={14} active={isPlaying} />
                <div className="ios-track-meta">
                  <div className="ios-track-title">
                    {currentTrack.name} · {currentTrack.en}
                  </div>
                  <div className="ios-track-sub">{currentTrack.desc}</div>
                  <div className="ios-live-pill">
                    <span>{currentTrack.moodLabel}</span>
                    <span>·</span>
                    <span>{currentTrack.kind === 'generative' ? '实时声景' : '管理员歌单'}</span>
                  </div>
                </div>
              </div>

              <div className="ios-scrubber-zone">
                <div className="ios-vis-box">
                  <Visualizer
                    isPlaying={isPlaying}
                    isExternalUrlActive={isExternalUrlActive}
                    bars={36}
                    width={312}
                    height={24}
                  />
                </div>

                {hasRealTimeline ? (
                  <>
                    <input
                      type="range"
                      className="ios-range"
                      min={0}
                      max={duration}
                      step={0.5}
                      value={currentTime}
                      onChange={(e) => seekTo(Number(e.target.value))}
                      aria-label="播放进度"
                      style={{
                        background: `linear-gradient(to right, var(--ios-range-fill) ${progressPct}%, var(--ios-range-track) ${progressPct}%)`,
                      }}
                    />
                    <div className="ios-time-row">
                      <span>{formatClock(currentTime)}</span>
                      <span>-{formatClock(Math.max(0, duration - currentTime))}</span>
                    </div>
                  </>
                ) : (
                  <div className="ios-time-row">
                    <span>{formatClock(elapsedSeconds)}</span>
                    <span>∞ 无尽生成音流</span>
                  </div>
                )}
              </div>

              <div className="ios-transport">
                <button
                  type="button"
                  className={`ios-ctrl-btn ${loopMode === 'single' ? 'is-active' : ''}`}
                  onClick={toggleLoopMode}
                  aria-label="切换循环模式"
                  title={loopMode === 'single' ? '单曲循环' : '列表循环'}
                  data-cursor="hover"
                >
                  {loopMode === 'single' ? (
                    <Repeat1 size={17} strokeWidth={1.7} />
                  ) : (
                    <Repeat size={17} strokeWidth={1.7} />
                  )}
                </button>

                <button
                  type="button"
                  className="ios-ctrl-btn"
                  onClick={() => void prev()}
                  aria-label="上一首"
                  data-cursor="hover"
                >
                  <Rewind size={19} fill="currentColor" strokeWidth={1.3} />
                </button>

                <button
                  type="button"
                  className="ios-play-btn"
                  onClick={() => void toggle()}
                  aria-label={isPlaying ? '暂停播放' : '开始播放'}
                  data-cursor="hover"
                >
                  {isPlaying ? (
                    <Pause size={20} fill="currentColor" strokeWidth={0} />
                  ) : (
                    <Play size={20} fill="currentColor" strokeWidth={0} style={{ marginLeft: 2 }} />
                  )}
                </button>

                <button
                  type="button"
                  className="ios-ctrl-btn"
                  onClick={() => void next()}
                  aria-label="下一首"
                  data-cursor="hover"
                >
                  <FastForward size={19} fill="currentColor" strokeWidth={1.3} />
                </button>

                <button
                  type="button"
                  className={`ios-ctrl-btn ${showQueue ? 'is-active' : ''}`}
                  onClick={() => setShowQueue((q) => !q)}
                  aria-label="展开歌单队列"
                  data-cursor="hover"
                >
                  <ListMusic size={17} strokeWidth={1.7} />
                </button>
              </div>

              <div className="ios-volume-row">
                <button
                  type="button"
                  className="ios-vol-icon-btn"
                  onClick={toggleMute}
                  aria-label={muted ? '取消静音' : '静音'}
                  data-cursor="hover"
                >
                  {muted || volume === 0 ? (
                    <VolumeX size={15} strokeWidth={1.6} />
                  ) : (
                    <Volume1 size={15} strokeWidth={1.6} />
                  )}
                </button>

                <input
                  type="range"
                  className="ios-range ios-vol-range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={effectiveVol}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  aria-label="音量"
                  style={{
                    background: `linear-gradient(to right, var(--ios-range-fill) ${volPct}%, var(--ios-range-track) ${volPct}%)`,
                  }}
                />

                <Volume2
                  size={15}
                  strokeWidth={1.6}
                  style={{ color: 'var(--ios-muted)' }}
                  aria-hidden="true"
                />
              </div>

              <div className="ios-card-footer">
                <span>已陪伴 {formatClock(elapsedSeconds)}</span>
                <button
                  type="button"
                  style={{ color: 'var(--accent)', fontSize: 10.5 }}
                  onClick={() => setShowQueue((q) => !q)}
                  data-cursor="hover"
                >
                  {showQueue ? '收起歌单' : `歌单 (${tracks.length})`}
                </button>
              </div>

              {showQueue && (
                <div className="ios-queue" role="region" aria-label="今夜歌单队列">
                  {tracks.map((t) => {
                    const active = t.id === currentTrack.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        className={`ios-queue-item ${active ? 'is-current' : ''}`}
                        onClick={() => void selectTrack(t.id)}
                        data-cursor="hover"
                      >
                        <span className="ios-queue-left">
                          <TrackCover track={t} size={34} radius={8} active={active && isPlaying} />
                          <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <span className="ios-queue-name">{t.name}</span>
                            <span className="ios-queue-en">{t.en}</span>
                          </span>
                        </span>
                        <span className="ios-queue-tag">
                          {active && isPlaying ? (
                            <>
                              <span className="nav-sound-bars is-live" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                              </span>
                              <span>LIVE</span>
                            </>
                          ) : (
                            t.moodLabel
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
