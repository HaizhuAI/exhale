import { AudioLines } from 'lucide-react';
import { usePlayer } from '../../audio/PlayerContext';
import { Annot } from '../Annot';
import { TrackCover } from './TrackCover';
import { Visualizer } from './Visualizer';
import './Player.css';

export function Playlist() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    isExternalUrlActive,
    selectTrack,
    toggle,
    setControllerOpen,
    statusError,
  } = usePlayer();

  return (
    <section id="sound" className="section">
      <div className="shell">
        <div className="section-header">
          <div>
            <div className="section-index">04 / 声景与歌单</div>
            <h2 className="section-title">
              声景 <em>/ Curated Soundscape</em>
            </h2>
            <p className="section-sub">
              由管理员策展的沉浸氛围声景与纯音乐列表。点击任意曲目即可切换，右下角悬浮球可随时呼出 iOS 风格音乐控制器。
            </p>
          </div>
          <span className="mono-label">CURATED PLAYLIST // {tracks.length} TRACKS</span>
        </div>

        <div className="sound-layout">
          <div className="playlist-list">
            {tracks.map((track, idx) => {
              const active = track.id === currentTrack.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  className={`playlist-row ${active ? 'is-current' : ''}`}
                  onClick={() => (active ? void toggle() : void selectTrack(track.id))}
                  data-cursor="hover"
                >
                  <span className="playlist-idx">
                    {active && isPlaying ? (
                      <AudioLines size={14} strokeWidth={1.6} color="var(--accent)" />
                    ) : (
                      String(idx + 1).padStart(2, '0')
                    )}
                  </span>

                  <TrackCover track={track} size={44} radius={10} active={active && isPlaying} />

                  <div style={{ minWidth: 0 }}>
                    <div className="playlist-title-main">
                      <span>{track.name}</span>
                      <span className="playlist-title-en">{track.en}</span>
                    </div>
                    <div className="playlist-sub">{track.desc}</div>
                  </div>

                  <span className="playlist-tag">{track.moodLabel}</span>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    {active && (
                      <Visualizer
                        isPlaying={isPlaying}
                        isExternalUrlActive={isExternalUrlActive}
                        bars={16}
                        width={56}
                        height={18}
                      />
                    )}
                    <span className="playlist-len">
                      {track.kind === 'generative' ? '∞' : 'AUDIO'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          <Annot className="sound-showcase-card beam-frame" label="NOW_PLAYING // CURATED" always>
            <div style={{ marginBottom: 22 }}>
              <TrackCover track={currentTrack} size={196} radius={18} active={isPlaying} />
            </div>

            <div className="mono-label" style={{ color: 'var(--accent)', marginBottom: 6 }}>
              {isPlaying ? 'NOW PLAYING' : 'STANDBY'} · {currentTrack.moodLabel}
            </div>
            <h3 style={{ margin: '0 0 6px', fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 400 }}>
              {currentTrack.name}{' '}
              <span style={{ color: 'var(--muted)', fontStyle: 'italic', fontSize: 20 }}>
                · {currentTrack.en}
              </span>
            </h3>
            <p style={{ margin: '0 0 20px', fontSize: 13.5, color: 'var(--muted)' }}>
              {currentTrack.desc}
            </p>

            <div style={{ marginBottom: 22 }}>
              <Visualizer
                isPlaying={isPlaying}
                isExternalUrlActive={isExternalUrlActive}
                bars={32}
                width={260}
                height={28}
              />
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <button
                type="button"
                className="btn-pill is-primary beam-pill"
                onClick={() => void toggle()}
                data-cursor="hover"
              >
                {isPlaying ? '暂停当前声音' : '开始播放'}
              </button>
              <button
                type="button"
                className="btn-pill"
                onClick={() => setControllerOpen(true)}
                data-player-trigger="true"
                data-cursor="hover"
              >
                展开悬浮控制器
              </button>
            </div>

            {statusError && (
              <p style={{ marginTop: 14, fontSize: 12.5, color: 'var(--error-color)' }}>{statusError}</p>
            )}

            <p className="mono-label" style={{ margin: '20px 0 0', lineHeight: 1.7 }}>
              所有音频均由管理员统一筛选与管理，为访客提供纯净专注的聆听环境。
            </p>
          </Annot>
        </div>
      </div>
    </section>
  );
}
