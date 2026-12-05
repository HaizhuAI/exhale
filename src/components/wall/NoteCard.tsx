import { motion } from 'framer-motion';
import { Flame, Heart } from 'lucide-react';
import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
} from 'react';
import { engine } from '../../audio/engine';
import { formatRelativeTime } from '../../lib/filter';
import { MOOD_MAP } from '../../lib/moods';
import { TINT_SWATCHES, type Note } from '../../lib/notes';
import { Annot } from '../Annot';

interface NoteCardProps {
  note: Note;
  hugged: boolean;
  onHug: (id: string) => void;
  onBurn: (id: string) => void;
  onOpen: (note: Note) => void;
}

function seededUnit(seed: string, salt: number): number {
  let h = 2166136261 ^ salt;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

const BURST_DELTAS = [
  { dx: '-18px', dy: '-34px' },
  { dx: '0px', dy: '-44px' },
  { dx: '18px', dy: '-32px' },
  { dx: '-10px', dy: '-24px' },
  { dx: '12px', dy: '-26px' },
];

export function NoteCard({ note, hugged, onHug, onBurn, onOpen }: NoteCardProps) {
  const mood = MOOD_MAP[note.mood] || MOOD_MAP.calm;
  const swatch = TINT_SWATCHES.find((s) => s.id === note.tint) || TINT_SWATCHES[0];
  const cardRef = useRef<HTMLDivElement | null>(null);
  const burnCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const onBurnRef = useRef(onBurn);
  onBurnRef.current = onBurn;

  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  const [burstKey, setBurstKey] = useState(0);
  const [burning, setBurning] = useState(false);

  const baseAngle = useMemo(() => (seededUnit(note.id, 1) - 0.5) * 3.0, [note.id]);
  const tapeAngle = useMemo(() => (seededUnit(note.id, 2) - 0.5) * 8.0, [note.id]);

  const reducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handlePointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (reducedMotion || burning) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rx = (0.5 - py) * 10;
    const ry = (px - 0.5) * 10;
    setTilt({
      rx: Math.max(-6, Math.min(6, rx)),
      ry: Math.max(-6, Math.min(6, ry)),
      gx: px * 100,
      gy: py * 100,
      hovering: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, hovering: false });
  };

  const handleHugClick = () => {
    if (hugged || burning) return;
    setBurstKey((k) => k + 1);
    engine.sfx.heart();
    onHug(note.id);
  };

  const handleBurnClick = () => {
    if (burning) return;
    setBurning(true);
    engine.sfx.whoosh();
    engine.sfx.crackle(1.4);
  };

  useEffect(() => {
    if (!burning) return;
    const canvas = burnCanvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) {
      const fallbackTimer = window.setTimeout(() => onBurnRef.current(note.id), 1550);
      return () => window.clearTimeout(fallbackTimer);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = card.offsetWidth + 16;
    const h = card.offsetHeight + 28;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    interface Ember {
      x: number;
      y: number;
      vx: number;
      vy: number;
      size: number;
      life: number;
      maxLife: number;
      hue: number;
    }

    const embers: Ember[] = [];
    const duration = 1550;
    const start = performance.now();
    let rafId = 0;
    let completed = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      const p = Math.min(1, elapsed / duration);
      ctx.clearRect(0, 0, w, h);

      const burnLineY = h - 14 - p * (h - 20);

      // Glowing ember front line
      if (p < 0.96) {
        const lineGrad = ctx.createLinearGradient(0, burnLineY - 12, 0, burnLineY + 14);
        lineGrad.addColorStop(0, 'rgba(255, 120, 40, 0)');
        lineGrad.addColorStop(0.5, 'rgba(255, 145, 58, 0.85)');
        lineGrad.addColorStop(1, 'rgba(255, 65, 30, 0)');
        ctx.fillStyle = lineGrad;
        ctx.fillRect(8, burnLineY - 12, w - 16, 26);

        // Spawn rising embers along the front
        for (let i = 0; i < 4; i++) {
          embers.push({
            x: 12 + Math.random() * (w - 24),
            y: burnLineY + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 1.4,
            vy: -1.4 - Math.random() * 2.4,
            size: 1.3 + Math.random() * 2.6,
            life: 0,
            maxLife: 24 + Math.random() * 26,
            hue: Math.random() < 0.72 ? 16 + Math.random() * 26 : mood.hue,
          });
        }
      }

      for (let i = embers.length - 1; i >= 0; i--) {
        const em = embers[i];
        em.x += em.vx;
        em.y += em.vy;
        em.vy -= 0.02;
        em.life++;
        const alpha = Math.max(0, 1 - em.life / em.maxLife);
        ctx.fillStyle = `hsla(${em.hue}, 95%, 64%, ${alpha.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(em.x, em.y, em.size * alpha, 0, Math.PI * 2);
        ctx.fill();
        if (em.life >= em.maxLife) {
          embers.splice(i, 1);
        }
      }

      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else if (!completed) {
        completed = true;
        onBurnRef.current(note.id);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [burning, mood.hue, note.id]);

  const cardStyle: CSSProperties = {
    '--note-h': mood.hue,
    '--note-tint': swatch.color,
    transform: reducedMotion
      ? undefined
      : `perspective(900px) rotate(${tilt.hovering ? 0 : baseAngle}deg) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) translateY(${tilt.hovering ? -4 : 0}px)`,
  } as CSSProperties;

  return (
    <motion.div
      className="wall-item"
      layout
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.9, transition: { duration: 0.25 } }}
      transition={{ type: 'spring', stiffness: 280, damping: 24 }}
    >
      <Annot>
        <div
          ref={cardRef}
          className={`note-card ${burning ? 'is-burning' : ''}`}
          style={cardStyle}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
        >
          <span
            className="note-tape"
            aria-hidden="true"
            style={{ transform: `translateX(-50%) rotate(${tapeAngle}deg)` }}
          />
          <div
            className="note-specular"
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255,255,255,0.12), transparent 56%)`,
            }}
          />

          <div className="note-card-erode">
            <button
              type="button"
              className="note-body-btn"
              onClick={() => onOpen(note)}
              data-cursor="hover"
              aria-label={`查看便利贴：${note.text.slice(0, 20)}`}
            >
              <p className="note-text">{note.text}</p>
            </button>

            <div className="note-meta">
              <span className="note-author" title={note.author}>
                {note.author}
              </span>
              <span>{formatRelativeTime(note.createdAt)}</span>
            </div>

            <div className="note-actions">
              <span className="note-mood-tag">
                <span className="note-mood-dot" />
                {mood.label} · {mood.en}
              </span>

              <div className="note-btn-group">
                <button
                  type="button"
                  className={`note-action-btn ${hugged ? 'is-hugged' : ''}`}
                  onClick={handleHugClick}
                  disabled={hugged || burning}
                  data-cursor="hover"
                  aria-label="给一个拥抱"
                >
                  <Heart
                    size={12.5}
                    strokeWidth={1.6}
                    fill={hugged ? 'currentColor' : 'none'}
                  />
                  <span>抱抱 {note.hugs}</span>
                  {burstKey > 0 && (
                    <span key={burstKey} className="hug-burst" aria-hidden="true">
                      {BURST_DELTAS.map((d, i) => (
                        <span
                          key={i}
                          className="hug-particle"
                          style={{ '--dx': d.dx, '--dy': d.dy, color: '#e58da0' } as CSSProperties}
                        >
                          <Heart size={9} fill="currentColor" strokeWidth={0} />
                        </span>
                      ))}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  className="note-action-btn is-burn"
                  onClick={handleBurnClick}
                  disabled={burning}
                  data-cursor="hover"
                  aria-label="燃烧这张便签"
                >
                  <Flame size={12} strokeWidth={1.6} />
                  <span>燃烧</span>
                </button>
              </div>
            </div>
          </div>

          {burning && <canvas ref={burnCanvasRef} className="burn-canvas" aria-hidden="true" />}
        </div>
      </Annot>
    </motion.div>
  );
}
