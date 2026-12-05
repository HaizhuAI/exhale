import { useCallback, useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';

interface CrackPoint {
  x: number;
  y: number;
  branches: Array<Array<{ x: number; y: number }>>;
}

interface Shard {
  pts: Array<{ x: number; y: number }>;
  cx: number;
  cy: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  alpha: number;
}

export function GlassSmash() {
  const [label, setLabel] = useState('');
  const [cracksCount, setCracksCount] = useState(0);
  const [shattered, setShattered] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cracksRef = useRef<CrackPoint[]>([]);
  const shardsRef = useRef<Shard[]>([]);
  const rafRef = useRef(0);

  const drawIntact = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.clearRect(0, 0, w, h);

    const isLight = document.documentElement.dataset.theme === 'light';

    // Subtle glass sheen
    const sheen = ctx.createLinearGradient(0, 0, w, h);
    sheen.addColorStop(0, isLight ? 'rgba(255, 255, 255, 0.65)' : 'rgba(255, 255, 255, 0.09)');
    sheen.addColorStop(0.45, isLight ? 'rgba(255, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(1, isLight ? 'rgba(220, 236, 240, 0.4)' : 'rgba(255, 255, 255, 0.06)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, w, h);

    if (label.trim()) {
      ctx.save();
      ctx.font = '600 28px "Noto Serif SC", serif';
      ctx.fillStyle = isLight ? 'rgba(20, 36, 46, 0.78)' : 'rgba(255, 255, 255, 0.72)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label.trim(), w / 2, h / 2);
      ctx.restore();
    }

    // Draw accumulated crack polylines
    for (const cp of cracksRef.current) {
      ctx.save();
      ctx.strokeStyle = isLight ? 'rgba(24, 44, 58, 0.8)' : 'rgba(240, 248, 255, 0.84)';
      ctx.shadowColor = isLight ? 'rgba(255, 255, 255, 0.9)' : 'rgba(180, 235, 255, 0.7)';
      ctx.shadowBlur = 4;
      ctx.lineWidth = isLight ? 1.45 : 1.25;
      for (const branch of cp.branches) {
        ctx.beginPath();
        branch.forEach((pt, i) => {
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [label]);

  useEffect(() => {
    if (!shattered) drawIntact();
  }, [shattered, drawIntact]);

  const triggerShatter = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || shattered) return;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    setShattered(true);
    engine.sfx.shatter();

    // Generate triangular glass shards across a jittered grid
    const cols = 8;
    const rows = 5;
    const grid: Array<Array<{ x: number; y: number }>> = [];
    for (let r = 0; r <= rows; r++) {
      const rowPts: Array<{ x: number; y: number }> = [];
      for (let c = 0; c <= cols; c++) {
        const jx = c === 0 || c === cols ? 0 : (Math.random() - 0.5) * (w / cols) * 0.55;
        const jy = r === 0 || r === rows ? 0 : (Math.random() - 0.5) * (h / rows) * 0.55;
        rowPts.push({ x: (c / cols) * w + jx, y: (r / rows) * h + jy });
      }
      grid.push(rowPts);
    }

    const shards: Shard[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tl = grid[r][c];
        const tr = grid[r][c + 1];
        const bl = grid[r + 1][c];
        const br = grid[r + 1][c + 1];
        const tris = [
          [tl, tr, br],
          [tl, br, bl],
        ];
        for (const pts of tris) {
          const cx = (pts[0].x + pts[1].x + pts[2].x) / 3;
          const cy = (pts[0].y + pts[1].y + pts[2].y) / 3;
          shards.push({
            pts: pts.map((p) => ({ x: p.x - cx, y: p.y - cy })),
            cx,
            cy,
            vx: (cx - w / 2) * 0.02 + (Math.random() - 0.5) * 3.5,
            vy: -1.5 - Math.random() * 3.2,
            rot: 0,
            vRot: (Math.random() - 0.5) * 0.14,
            alpha: 0.9,
          });
        }
      }
    }
    shardsRef.current = shards;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const tick = () => {
      const cw = canvas.clientWidth;
      const ch = canvas.clientHeight;
      ctx.clearRect(0, 0, cw, ch);

      let alive = false;
      for (const s of shardsRef.current) {
        s.vy += 0.32;
        s.cx += s.vx;
        s.cy += s.vy;
        s.rot += s.vRot;
        if (s.cy < ch + 60) alive = true;
        s.alpha = Math.max(0, 1 - s.cy / (ch + 70));

        ctx.save();
        ctx.translate(s.cx, s.cy);
        ctx.rotate(s.rot);
        ctx.beginPath();
        s.pts.forEach((p, idx) => {
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.closePath();
        const isLight = document.documentElement.dataset.theme === 'light';
        ctx.fillStyle = isLight
          ? `rgba(255, 255, 255, ${(0.55 * s.alpha).toFixed(3)})`
          : `rgba(220, 238, 255, ${(0.18 * s.alpha).toFixed(3)})`;
        ctx.strokeStyle = isLight
          ? `rgba(24, 44, 58, ${(0.5 * s.alpha).toFixed(3)})`
          : `rgba(255, 255, 255, ${(0.55 * s.alpha).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      if (alive) {
        rafRef.current = requestAnimationFrame(tick);
      }
    };

    rafRef.current = requestAnimationFrame(tick);
  }, [shattered]);

  useEffect(() => {
    return () => cancelAnimationFrame(rafRef.current);
  }, []);

  const handleClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (shattered) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    const rays = 9 + Math.floor(Math.random() * 5);
    const branches: Array<Array<{ x: number; y: number }>> = [];
    for (let i = 0; i < rays; i++) {
      const baseAngle = (i / rays) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const segs = 3 + Math.floor(Math.random() * 4);
      const line = [{ x, y }];
      let px = x;
      let py = y;
      for (let s = 0; s < segs; s++) {
        const len = 18 + Math.random() * 32;
        const a = baseAngle + (Math.random() - 0.5) * 0.4;
        px += Math.cos(a) * len;
        py += Math.sin(a) * len;
        line.push({ x: px, y: py });
      }
      branches.push(line);
    }

    cracksRef.current.push({ x, y, branches });
    const nextCount = cracksRef.current.length;
    setCracksCount(nextCount);
    engine.sfx.crack();
    drawIntact();

    if (nextCount >= 12) {
      triggerShatter();
    }
  };

  const resetPane = () => {
    cancelAnimationFrame(rafRef.current);
    cracksRef.current = [];
    shardsRef.current = [];
    setCracksCount(0);
    setShattered(false);
  };

  return (
    <div>
      <div className="game-stage-bar">
        <span className="mono-label">
          {shattered
            ? '玻璃已彻底碎裂'
            : `点击玻璃敲出裂纹 (${cracksCount}/12) · 双击或满 12 次直接碎裂`}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          {!shattered && (
            <button
              type="button"
              className="btn-pill"
              onClick={triggerShatter}
              data-cursor="hover"
            >
              直接击碎
            </button>
          )}
          <button type="button" className="btn-pill is-primary" onClick={resetPane} data-cursor="hover">
            再来一块
          </button>
        </div>
      </div>

      <input
        type="text"
        className="wall-search"
        style={{ width: '100%', marginBottom: 14, fontFamily: 'var(--font-sans)' }}
        maxLength={32}
        value={label}
        onChange={(e) => setLabel(e.target.value)}
        placeholder="刻在玻璃上的词（比如让你烦的名字或事情）…"
      />

      <div className="smash-stage">
        <canvas
          ref={canvasRef}
          className="smash-canvas"
          onClick={handleClick}
          onDoubleClick={triggerShatter}
        />
      </div>
    </div>
  );
}
