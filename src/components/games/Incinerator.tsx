import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';

const INCINERATOR_COUNT_KEY = 'exhale.incinerated.v1';

const COMFORT_LINES = [
  '火光带走了它的重量，剩下的风只吹向未来。',
  '有些事情不需要想通，烧成灰就够了。',
  '允许这一页翻过去，你已经很努力了。',
  '灰烬落下去的时候，胸口应该空出一小块地方了吧。',
  '今晚之后，它只是一阵散掉的烟。',
  '没关系，没完成的事、没说出口的话，都先放过自己。',
  '情绪有出口，人就不会一直困在原地。',
  '深吸一口干净的空气，你比昨晚更轻一点了。',
];

function readCount(): number {
  try {
    const raw = Number(localStorage.getItem(INCINERATOR_COUNT_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
}

export function Incinerator() {
  const [worry, setWorry] = useState('');
  const [burning, setBurning] = useState(false);
  const [quoteIdx, setQuoteIdx] = useState<number | null>(null);
  const [count, setCount] = useState(readCount);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  const ignite = () => {
    const trimmed = worry.trim();
    if (!trimmed || burning) return;
    setBurning(true);
    engine.sfx.whoosh();
    engine.sfx.crackle(1.5);

    const nextCount = count + 1;
    setCount(nextCount);
    try {
      localStorage.setItem(INCINERATOR_COUNT_KEY, String(nextCount));
    } catch {
      // ignore
    }

    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) {
      window.setTimeout(() => {
        setBurning(false);
        setWorry('');
        setQuoteIdx((prev) => ((prev ?? -1) + 1) % COMFORT_LINES.length);
      }, 1600);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = box.clientWidth;
    const h = box.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const chars = Array.from(trimmed);
    interface CharParticle {
      ch: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      life: number;
      maxLife: number;
    }

    const particles: CharParticle[] = chars.map((ch, idx) => ({
      ch,
      x: w * 0.16 + ((idx % 18) / 18) * (w * 0.68) + (Math.random() - 0.5) * 10,
      y: 78 + Math.floor(idx / 18) * 24,
      vx: (Math.random() - 0.5) * 1.6,
      vy: -1.1 - Math.random() * 2.2,
      life: 0,
      maxLife: 45 + Math.random() * 35,
    }));

    const embers = Array.from({ length: 48 }, () => ({
      x: w * 0.15 + Math.random() * (w * 0.7),
      y: h - 30 - Math.random() * 40,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -1.5 - Math.random() * 2.5,
      r: 1.2 + Math.random() * 2.5,
      life: 0,
      maxLife: 40 + Math.random() * 45,
    }));

    let rafId = 0;
    const start = performance.now();

    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);

      ctx.font = '18px "Noto Serif SC", serif';
      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy -= 0.03;
        p.life++;
        const ratio = Math.min(1, p.life / p.maxLife);
        const alpha = Math.max(0, 1 - ratio);
        const hue = 42 - ratio * 28;
        ctx.fillStyle = `hsla(${hue}, 96%, 62%, ${alpha.toFixed(3)})`;
        ctx.fillText(p.ch, p.x, p.y);
      }

      for (const em of embers) {
        em.x += em.vx;
        em.y += em.vy;
        em.life++;
        const alpha = Math.max(0, 1 - em.life / em.maxLife);
        ctx.fillStyle = `rgba(255, 132, 54, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(em.x, em.y, em.r * alpha, 0, Math.PI * 2);
        ctx.fill();
      }

      if (elapsed < 1650) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        setBurning(false);
        setWorry('');
        setQuoteIdx((prev) => ((prev ?? -1) + 1) % COMFORT_LINES.length);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    return () => {
      const ctx = canvas?.getContext('2d');
      if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, []);

  return (
    <div>
      <div className="game-stage-bar">
        <span className="mono-label">
          已焚烧 <strong style={{ color: 'var(--accent)' }}>{count}</strong> 件烦恼
        </span>
      </div>

      <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
        <input
          type="text"
          className="wall-search"
          style={{ flex: 1, minWidth: 200, fontFamily: 'var(--font-sans)' }}
          maxLength={120}
          value={worry}
          onChange={(e) => setWorry(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') ignite();
          }}
          placeholder="写下一件想烧掉的烦恼、人名或坏情绪…"
          disabled={burning}
        />
        <button
          type="button"
          className="btn-pill is-primary"
          onClick={ignite}
          disabled={!worry.trim() || burning}
          data-cursor="hover"
        >
          {burning ? '焚烧中…' : '投入焚化炉'}
        </button>
      </div>

      <div ref={boxRef} className="incinerator-box">
        <canvas ref={canvasRef} className="incinerator-canvas" aria-hidden="true" />
        <div className={`paper-slip ${burning ? 'is-burning' : ''}`}>
          {worry.trim() ? worry : '纸条待命 · 在上方写下想销毁的话'}
        </div>

        <div className="furnace-glow">CHAMBER // 1200°C READY</div>
      </div>

      {quoteIdx !== null && (
        <div className="comfort-quote" aria-live="polite">
          {COMFORT_LINES[quoteIdx]}
        </div>
      )}
    </div>
  );
}
