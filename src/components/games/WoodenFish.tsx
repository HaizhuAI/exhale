import { Pause, Play, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';

const STORAGE_KEY = 'exhale.woodfish.v1';
const PHRASES = ['功德 +1', '烦恼 -1', '焦虑 -1', '平静 +1'];
const DIAL_TICKS = Array.from({ length: 36 }, (_, i) => i * 10);

interface FloatMsg {
  id: number;
  text: string;
  dx: number;
}

function readSavedCount(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

export function WoodenFish() {
  const [count, setCount] = useState<number>(readSavedCount);
  const [phrase, setPhrase] = useState(PHRASES[0]);
  const [customPhrase, setCustomPhrase] = useState('');
  const [autoMode, setAutoMode] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [ripples, setRipples] = useState<number[]>([]);
  const [floats, setFloats] = useState<FloatMsg[]>([]);

  const seqRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, String(count));
    } catch {
      // ignore storage errors
    }
  }, [count]);

  const strike = useCallback(() => {
    void engine.unlock().then(() => {
      const pitch = 0.96 + Math.random() * 0.08;
      engine.sfx.woodblock(pitch);
    });

    const id = ++seqRef.current;
    const label = customPhrase.trim() || phrase;
    const dx = Math.round((Math.random() - 0.5) * 44);

    setCount((c) => c + 1);
    setPressed(true);
    setRipples((prev) => [...prev.slice(-4), id]);
    setFloats((prev) => [...prev.slice(-6), { id, text: label, dx }]);

    const pressTimer = window.setTimeout(() => setPressed(false), 110);
    const cleanTimer = window.setTimeout(() => {
      setRipples((prev) => prev.filter((item) => item !== id));
      setFloats((prev) => prev.filter((item) => item.id !== id));
    }, 900);

    timersRef.current.push(pressTimer, cleanTimer);
  }, [customPhrase, phrase]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => window.clearTimeout(t));
    };
  }, []);

  useEffect(() => {
    if (!autoMode) return;
    const id = window.setInterval(() => {
      strike();
    }, 900);
    return () => window.clearInterval(id);
  }, [autoMode, strike]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || e.repeat) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      e.preventDefault();
      strike();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [strike]);

  return (
    <div className="woodfish-wrap">
      <div className="game-stage-bar">
        <span className="mono-label">累计敲击 · {count} 次 · 轻触音磬或按空格键</span>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className={`btn-pill ${autoMode ? 'is-primary beam-pill' : ''}`}
            onClick={() => setAutoMode((a) => !a)}
            data-cursor="hover"
          >
            {autoMode ? <Pause size={13} strokeWidth={1.6} /> : <Play size={13} strokeWidth={1.6} />}
            <span>{autoMode ? '停止自动' : '自动敲击'}</span>
          </button>
          <button
            type="button"
            className="btn-pill"
            onClick={() => setCount(0)}
            data-cursor="hover"
          >
            <RotateCcw size={13} strokeWidth={1.6} />
            <span>归零</span>
          </button>
        </div>
      </div>

      <div className="woodfish-phrases">
        {PHRASES.map((p) => (
          <button
            key={p}
            type="button"
            className={`btn-pill ${!customPhrase.trim() && phrase === p ? 'is-active' : ''}`}
            style={{ padding: '5px 12px', fontSize: 12 }}
            onClick={() => {
              setCustomPhrase('');
              setPhrase(p);
            }}
            data-cursor="hover"
          >
            {p}
          </button>
        ))}
        <input
          type="text"
          className="wall-search"
          style={{ width: 146, padding: '5px 12px', fontSize: 12, fontFamily: 'var(--font-sans)' }}
          maxLength={10}
          value={customPhrase}
          onChange={(e) => setCustomPhrase(e.target.value)}
          placeholder="自定义飘字…"
        />
      </div>

      <div className="woodfish-stage">
        <div className="woodfish-float-layer" aria-hidden="true">
          {floats.map((f) => (
            <span key={f.id} className="woodfish-float-text" style={{ marginLeft: f.dx }}>
              {f.text}
            </span>
          ))}
        </div>

        <div className="woodfish-pad-shell">
          <svg className="woodfish-ticks" viewBox="0 0 210 210" aria-hidden="true">
            {DIAL_TICKS.map((deg) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const inner = deg % 30 === 0 ? 90 : 94;
              const outer = 100;
              return (
                <line
                  key={deg}
                  x1={105 + inner * Math.cos(rad)}
                  y1={105 + inner * Math.sin(rad)}
                  x2={105 + outer * Math.cos(rad)}
                  y2={105 + outer * Math.sin(rad)}
                  stroke="currentColor"
                  strokeWidth={deg % 30 === 0 ? 1.3 : 0.9}
                  strokeOpacity={deg % 30 === 0 ? 0.36 : 0.16}
                />
              );
            })}
          </svg>

          {ripples.map((r) => (
            <span key={r} className="woodfish-ripple" aria-hidden="true" />
          ))}

          <button
            type="button"
            className={`woodfish-pad beam-orb is-live ${pressed ? 'is-pressed' : ''}`}
            onClick={strike}
            aria-label="敲击电子木鱼"
            data-cursor="hover"
          >
            <span className="woodfish-pad-inner">
              <span className="woodfish-pad-ring" />
              <span className="woodfish-pad-count">{count}</span>
              <span className="woodfish-pad-sub">TAP // SPACE</span>
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
