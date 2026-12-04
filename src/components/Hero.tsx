import { useEffect, useState } from 'react';
import { usePlayer } from '../audio/PlayerContext';
import { useMood } from '../lib/MoodContext';
import { MoodPicker } from './MoodPicker';
import './Hero.css';

interface HeroProps {
  notesCount: number;
  totalHugs: number;
}

export function Hero({ notesCount, totalHugs }: HeroProps) {
  const { mood } = useMood();
  const { tracks, selectTrack, currentTrack, isPlaying } = usePlayer();
  const [typedText, setTypedText] = useState(mood.desc);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setTypedText(mood.desc);
      return;
    }
    setTypedText('');
    let idx = 0;
    const id = window.setInterval(() => {
      idx++;
      setTypedText(mood.desc.slice(0, idx));
      if (idx >= mood.desc.length) {
        window.clearInterval(id);
      }
    }, 55);
    return () => window.clearInterval(id);
  }, [mood.desc]);

  const recommended = tracks.find((t) => t.id === mood.trackId) || tracks[0];
  const isAlreadyPlayingThis = isPlaying && currentTrack.id === recommended.id;

  return (
    <section id="mood" className="hero-section">
      <div className="shell">
        <div className="hero-top-meta">
          <div className="section-index">01 / 情绪调色盘</div>
          <span className="mono-label">SPECTRUM // HUE {mood.hue}°</span>
        </div>

        <h1 className="hero-headline">
          今天，你的心情是什么颜色？
          <span className="hero-headline-en">
            What color does your breath carry tonight?
          </span>
        </h1>

        <MoodPicker />

        <div className="hero-response-bar">
          <div className="hero-typewriter" aria-live="polite">
            <span>{typedText}</span>
            <span className="hero-cursor-blink" aria-hidden="true" />
          </div>

          <button
            type="button"
            className={`btn-pill ${isAlreadyPlayingThis ? 'is-primary' : ''}`}
            onClick={() => void selectTrack(recommended.id)}
            data-cursor="hover"
          >
            <span>{isAlreadyPlayingThis ? '正在播放' : '播放适合的声音 →'}</span>
            <span>
              {recommended.name} · {recommended.en}
            </span>
          </button>
        </div>

        <div className="hero-stats-row">
          <span>
            已有 <strong className="hero-stat-val">{notesCount}</strong> 份情绪被安放
          </span>
          <span>
            今日拥抱 <strong className="hero-stat-val">{totalHugs}</strong>
          </span>
          <span>
            当前频率 <strong className="hero-stat-val">{mood.label} ({mood.en})</strong>
          </span>
        </div>
      </div>
    </section>
  );
}
