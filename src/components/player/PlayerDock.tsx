import { useState, type CSSProperties } from 'react';
import { usePlayer } from '../../audio/PlayerContext';
import { Visualizer } from './Visualizer';
import './Player.css';

function formatTimer(sec: number): string {
  const m = String(Math.floor(sec / 60)).padStart(2, '0');
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

export function PlayerDock() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    volume,
    muted,
    elapsedSeconds,
    isExternalUrlActive,
    toggle,
    next,
    prev,
    selectTrack,
    setVolume,
    toggleMute,
  } = usePlayer();

  const [drawerOpen, setDrawerOpen] = useState(false);

  return (
    <div className="player-dock-wrap">
      {drawerOpen && (
        <div className="player-drawer glass" role="region" aria-label="快速切换歌单">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="mono-label">PLAYLIST ({tracks.length})</span>
            <a
              href="#sound"
              className="mono-label"
              style={{ color: 'var(--accent)' }}
              onClick={() => setDrawerOpen(false)}
            >
              管理自定义声音 →
            </a>
          </div>
          {tracks.map((t, i) => {
            const active = t.id === currentTrack.id;
            return (
              <button
                key={t.id}
                type="button"
                className={`playlist-row ${active ? 'is-current' : ''}`}
                style={{ padding: '9px 10px' }}
                onClick={() => {
                  void selectTrack(t.id);
                  setDrawerOpen(false);
                }}
                data-cursor="hover"
              >
                <span className="playlist-idx">{String(i + 1).padStart(2, '0')}</span>
                <span style={{ fontSize: 13.5 }}>
                  {t.name} <span style={{ color: 'var(--muted)', fontSize: 12 }}>· {t.en}</span>
                </span>
                <span className="playlist-tag">{t.moodLabel}</span>
                <span className="playlist-len">{active && isPlaying ? 'LIVE' : ''}</span>
              </button>
            );
          })}
        </div>
      )}

      <div className="player-dock glass">
        <div className="dock-left">
          <div
            className={`dock-disc ${isPlaying ? 'is-spinning' : ''}`}
            style={{ '--disc-h': currentTrack.hue } as CSSProperties}
            aria-hidden="true"
          />
          <div className="dock-info">
            <div className="dock-title">
              {currentTrack.name} · {currentTrack.en}
            </div>
            <div className="dock-meta">
              {isPlaying ? 'PLAYING' : 'PAUSED'} · {currentTrack.moodLabel}
            </div>
          </div>
        </div>

        <div className="dock-controls">
          <button
            type="button"
            className="dock-btn"
            onClick={() => void prev()}
            aria-label="上一首"
            data-cursor="hover"
          >
            ‹
          </button>
          <button
            type="button"
            className="dock-btn is-play"
            onClick={() => void toggle()}
            aria-label={isPlaying ? '暂停播放' : '开始播放'}
            data-cursor="hover"
          >
            {isPlaying ? '❚❚' : '▶'}
          </button>
          <button
            type="button"
            className="dock-btn"
            onClick={() => void next()}
            aria-label="下一首"
            data-cursor="hover"
          >
            ›
          </button>
        </div>

        <div className="dock-right">
          <div className="dock-vis-wrap">
            <Visualizer
              isPlaying={isPlaying}
              isExternalUrlActive={isExternalUrlActive}
              bars={28}
              width={92}
              height={22}
            />
          </div>

          <button
            type="button"
            className="dock-btn"
            onClick={toggleMute}
            aria-label={muted ? '取消静音' : '静音'}
            data-cursor="hover"
          >
            {muted || volume === 0 ? '🔇' : '🔊'}
          </button>

          <input
            type="range"
            className="dock-volume"
            min={0}
            max={1}
            step={0.01}
            value={muted ? 0 : volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="音量"
          />

          <span className="dock-timer">已陪伴 {formatTimer(elapsedSeconds)}</span>

          <button
            type="button"
            className="btn-pill dock-playlist-btn"
            onClick={() => setDrawerOpen((o) => !o)}
            data-cursor="hover"
          >
            歌单
          </button>
        </div>
      </div>
    </div>
  );
}
