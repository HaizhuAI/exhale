import { useEffect, useState } from 'react';
import { usePlayer } from '../audio/PlayerContext';
import './Nav.css';

const SECTIONS = [
  { id: 'sanctuary', index: '01', label: '序幕' },
  { id: 'wall', index: '02', label: '树洞墙' },
  { id: 'games', index: '03', label: '解压室' },
  { id: 'sound', index: '04', label: '声景' },
];

export function Nav() {
  const { currentTrack, isPlaying, toggleController } = usePlayer();
  const [activeId, setActiveId] = useState('sanctuary');
  const [clock, setClock] = useState(() => formatNow());

  useEffect(() => {
    const id = window.setInterval(() => setClock(formatNow()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const elements = SECTIONS.map((s) => document.getElementById(s.id)).filter(
      (el): el is HTMLElement => Boolean(el),
    );
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -50% 0px', threshold: [0.15, 0.35, 0.6] },
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <header className="top-nav glass">
      <div className="shell top-nav-inner">
        <a href="#sanctuary" className="nav-brand" data-cursor="hover">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="4.5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
            <path d="M8 8h8M8 12h6M8 16h8M8 8v8" stroke="#ececef" strokeWidth="1.5" strokeLinecap="square" />
            <circle cx="16.5" cy="12" r="1.3" fill="var(--accent)" />
          </svg>
          <span className="nav-brand-en">EXHALE</span>
          <span className="nav-brand-zh">· 呼出</span>
        </a>

        <nav className="nav-links" aria-label="主导航">
          {SECTIONS.map((s) => (
            <a
              key={s.id}
              href={`#${s.id}`}
              className={`nav-link ${activeId === s.id ? 'is-active' : ''}`}
              data-cursor="hover"
            >
              <span className="nav-link-idx">{s.index}</span>
              <span>{s.label}</span>
            </a>
          ))}
        </nav>

        <div className="nav-right">
          <span className="nav-clock">{clock}</span>
          <button
            type="button"
            className="nav-sound-pill"
            onClick={toggleController}
            data-player-trigger="true"
            data-cursor="hover"
            aria-label="打开音乐控制器"
          >
            <span className={`nav-sound-bars ${isPlaying ? 'is-live' : ''}`} aria-hidden="true">
              <span />
              <span />
              <span />
            </span>
            <span>{currentTrack.name}</span>
          </button>
        </div>
      </div>
    </header>
  );
}

function formatNow(): string {
  const d = new Date();
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  const s = String(d.getSeconds()).padStart(2, '0');
  return `${h}:${m}:${s}`;
}
