import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { usePlayer } from '../../audio/PlayerContext';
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
      // Do not close if clicking nav sound toggle pill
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
              className="ios-fab"
              onClick={toggleController}
              aria-label="展开音乐控制器"
              data-cursor="hover"
            >
              <span
                className={`ios-fab-ring ${isPlaying ? 'is-spinning' : ''}`}
                aria-hidden="true"
              />
              {isPlaying ? (
                <span className="ios-fab-bars" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#ffffff" aria-hidden="true">
                  <path d="M8 5.5v13l10-6.5-10-6.5z" />
                </svg>
              )}
            </button>
          </motion.div>
        ) : (
          <motion.div
            key="ios-card"
            className="ios-player-card"
            role="dialog"
            aria-label="iOS 悬浮音乐控制器"
            initial={{ opacity: 0, scale: 0.9, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 18 }}
            transition={{ type: 'spring', stiffness: 380, damping: 30 }}
          >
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
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
            </div>

            <div className="ios-now-head">
              <div className="ios-artwork" aria-hidden="true">
                <div className={`ios-artwork-disc ${isPlaying ? 'is-spinning' : ''}`} />
              </div>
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
                      background: `linear-gradient(to right, rgba(255,255,255,0.88) ${progressPct}%, rgba(255,255,255,0.16) ${progressPct}%)`,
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
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 2l4 4-4 4" />
                  <path d="M3 11v-1a4 4 0 0 1 4-4h14" />
                  <path d="M7 22l-4-4 4-4" />
                  <path d="M21 13v1a4 4 0 0 1-4 4H3" />
                  {loopMode === 'single' && (
                    <text x="10.5" y="14.5" fontSize="7" fill="currentColor" stroke="none">
                      1
                    </text>
                  )}
                </svg>
              </button>

              <button
                type="button"
                className="ios-ctrl-btn"
                onClick={() => void prev()}
                aria-label="上一首"
                data-cursor="hover"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M11 12l8-6v12l-8-6zm-7 0l8-6v12l-8-6z" />
                </svg>
              </button>

              <button
                type="button"
                className="ios-play-btn"
                onClick={() => void toggle()}
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                data-cursor="hover"
              >
                {isPlaying ? (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <rect x="6" y="5" width="4" height="14" rx="1.2" />
                    <rect x="14" y="5" width="4" height="14" rx="1.2" />
                  </svg>
                ) : (
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}>
                    <path d="M7 5.2v13.6L18.5 12 7 5.2z" />
                  </svg>
                )}
              </button>

              <button
                type="button"
                className="ios-ctrl-btn"
                onClick={() => void next()}
                aria-label="下一首"
                data-cursor="hover"
              >
                <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M13 12L5 6v12l8-6zm7 0l-8-6v12l8-6z" />
                </svg>
              </button>

              <button
                type="button"
                className={`ios-ctrl-btn ${showQueue ? 'is-active' : ''}`}
                onClick={() => setShowQueue((q) => !q)}
                aria-label="展开歌单队列"
                data-cursor="hover"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M4 6h16M4 12h10M4 18h8" />
                  <circle cx="18" cy="17" r="2.5" />
                  <path d="M20.5 17V10" />
                </svg>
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
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M22 9l-6 6M16 9l6 6" />
                  </svg>
                ) : (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M11 5L6 9H2v6h4l5 4V5z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  </svg>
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
                  background: `linear-gradient(to right, rgba(255,255,255,0.88) ${volPct}%, rgba(255,255,255,0.16) ${volPct}%)`,
                }}
              />

              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M11 5L6 9H2v6h4l5 4V5z" />
                <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                <path d="M18.8 5.2a9.5 9.5 0 0 1 0 13.6" />
              </svg>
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
                      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <span className="ios-queue-name">{t.name}</span>
                        <span className="ios-queue-en">{t.en}</span>
                      </span>
                      <span className="ios-queue-tag">
                        {active && isPlaying ? '▶ LIVE' : t.moodLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
