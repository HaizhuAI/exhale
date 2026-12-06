import { ArrowDown, AudioLines, Flame } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { usePlayer } from '../audio/PlayerContext';
import {
  getPostCooldownRemaining,
  markPostTimestamp,
  MAX_NOTE_LENGTH,
  MIN_NOTE_LENGTH,
  sanitizeNoteText,
} from '../lib/filter';
import type { Note } from '../lib/notes';
import { useScene } from '../lib/SceneContext';
import { resolveSceneUrl } from '../lib/scenes';
import { Annot } from './Annot';
import './Hero.css';

interface HeroProps {
  notes: Note[];
  totalHugs: number;
  onQuickPost: (text: string) => Promise<void>;
  onOpenMusic: () => void;
}

const VENT_COMFORT_LINES = [
  '它已经化成一阵轻烟消散了，你可以松一口气了。',
  '不说给任何人听也没关系，火光接住了这句心事。',
  '把沉重留给刚才，把轻盈留给接下来的呼吸。',
  '此刻过去了，你依然稳稳地站在这里。',
];

export function Hero({ notes, totalHugs, onQuickPost, onOpenMusic }: HeroProps) {
  const { currentTrack, isPlaying } = usePlayer();
  const { scene, togglePicker } = useScene();

  const [ventText, setVentText] = useState('');
  const [burning, setBurning] = useState(false);
  const [ventFeedback, setVentFeedback] = useState<string | null>(null);
  const [posting, setPosting] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [whisperIdx, setWhisperIdx] = useState(0);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const celebrateTimerRef = useRef<number>(0);

  const triggerCelebrate = () => {
    setCelebrating(true);
    window.clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = window.setTimeout(() => setCelebrating(false), 1150);
  };

  useEffect(() => {
    return () => window.clearTimeout(celebrateTimerRef.current);
  }, []);

  useEffect(() => {
    if (notes.length <= 1) return;
    const id = window.setInterval(() => {
      setWhisperIdx((i) => (i + 1) % notes.length);
    }, 6000);
    return () => window.clearInterval(id);
  }, [notes.length]);

  const handleQuickBurn = () => {
    const trimmed = ventText.trim();
    if (!trimmed || burning) {
      setVentFeedback('先在上面写下哪怕半句话，再交给火光吧。');
      return;
    }
    setVentFeedback(null);
    setBurning(true);
    triggerCelebrate();
    engine.sfx.whoosh();
    engine.sfx.crackle(1.2);

    const canvas = canvasRef.current;
    const card = cardRef.current;
    if (!canvas || !card) {
      window.setTimeout(() => {
        setBurning(false);
        setVentText('');
        setVentFeedback(
          VENT_COMFORT_LINES[Math.floor(Math.random() * VENT_COMFORT_LINES.length)],
        );
      }, 1300);
      return;
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = card.clientWidth;
    const h = card.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const chars = Array.from(trimmed.slice(0, 64));
    const particles = chars.map((ch, idx) => ({
      ch,
      x: 28 + ((idx % 22) / 22) * Math.max(120, w - 56) + (Math.random() - 0.5) * 8,
      y: 78 + Math.floor(idx / 22) * 24,
      vx: (Math.random() - 0.5) * 1.4,
      vy: -1.1 - Math.random() * 2.1,
      life: 0,
      maxLife: 42 + Math.random() * 28,
    }));

    let rafId = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      ctx.font = '16px "Noto Serif SC", serif';

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy -= 0.025;
        p.life++;
        const ratio = Math.min(1, p.life / p.maxLife);
        const alpha = Math.max(0, 1 - ratio);
        const hue = 36 - ratio * 24;
        ctx.fillStyle = `hsla(${hue}, 88%, 62%, ${alpha.toFixed(3)})`;
        ctx.fillText(p.ch, p.x, p.y);
      }

      if (elapsed < 1300) {
        rafId = requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, w, h);
        setBurning(false);
        setVentText('');
        setVentFeedback(
          VENT_COMFORT_LINES[Math.floor(Math.random() * VENT_COMFORT_LINES.length)],
        );
      }
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  };

  const handleQuickPost = async () => {
    const cleaned = sanitizeNoteText(ventText);
    if (cleaned.length < MIN_NOTE_LENGTH) {
      setVentFeedback(`至少写下 ${MIN_NOTE_LENGTH} 个字再放进树洞。`);
      return;
    }
    const cd = getPostCooldownRemaining();
    if (cd > 0) {
      setVentFeedback(`请稍微歇一会再发布（剩余 ${cd} 秒）。`);
      return;
    }
    setPosting(true);
    setVentFeedback(null);
    try {
      await onQuickPost(cleaned);
      markPostTimestamp();
      setVentText('');
      triggerCelebrate();
      engine.sfx.heart();
      setVentFeedback('已化作匿名便利贴，悄悄放进了下方树洞墙。');
    } catch {
      setVentFeedback('投递没有成功，请稍后再试。');
    } finally {
      setPosting(false);
    }
  };

  const whisper = notes.length > 0 ? notes[whisperIdx % notes.length] : null;

  return (
    <section id="sanctuary" className="hero-section">
      <div className="shell">
        <div className="hero-top-meta">
          <div className="section-index">01 / 沉浸序幕</div>
          <span className="mono-label">
            SANCTUARY // {scene.en.toUpperCase()} · {currentTrack.name} ·{' '}
            {isPlaying ? 'ON AIR' : 'STANDBY'}
          </span>
        </div>

        <h1 className="hero-headline">
          {scene.theme === 'light' ? '把说不出口的，交给风与光。' : '把说不出口的，交给今夜。'}
          <span className="hero-headline-en">
            {scene.theme === 'light'
              ? 'Leave the unspoken to the light.'
              : 'Leave the unspoken to the night.'}
          </span>
        </h1>

        <Annot label="QUICK_RELEASE // 200 CHARS" always>
          <div
            ref={cardRef}
            className={`hero-vent-card glass beam-frame ${celebrating ? 'is-celebrate' : ''}`}
          >
            <canvas ref={canvasRef} className="hero-vent-canvas" aria-hidden="true" />
            <div className="hero-vent-head">
              <span className="mono-label" style={{ color: 'var(--accent)' }}>
                此刻呼出 · QUICK VENT
              </span>
              <span className="mono-label">
                {ventText.length} / {MAX_NOTE_LENGTH}
              </span>
            </div>

            <textarea
              className={`hero-vent-textarea ${burning ? 'is-burning' : ''}`}
              value={ventText}
              maxLength={MAX_NOTE_LENGTH}
              onChange={(e) => setVentText(e.target.value)}
              placeholder="此时此刻想说什么？写下它，放进匿名树洞，或在这里亲手烧掉…"
              disabled={burning || posting}
            />

            <div className="hero-vent-footer">
              <span className="mono-label">
                完全匿名 · 可随时销毁 · 无任何社交压力
              </span>
              <div className="hero-vent-actions">
                <button
                  type="button"
                  className="btn-pill"
                  onClick={handleQuickBurn}
                  disabled={burning || posting}
                  data-cursor="hover"
                >
                  <Flame size={13} strokeWidth={1.6} />
                  <span>{burning ? '燃烧消散中…' : '当场烧掉'}</span>
                </button>
                <button
                  type="button"
                  className="btn-pill is-primary beam-pill"
                  onClick={() => void handleQuickPost()}
                  disabled={burning || posting}
                  data-cursor="hover"
                >
                  {posting ? '正在放进树洞…' : '放进树洞'}
                </button>
              </div>
            </div>

            {ventFeedback && (
              <div className="hero-burn-quote" aria-live="polite">
                {ventFeedback}
              </div>
            )}
          </div>
        </Annot>

        {whisper && (
          <div className="hero-whisper-bar">
            <div className="hero-whisper-text">
              “{whisper.text.length > 56 ? `${whisper.text.slice(0, 56)}…` : whisper.text}”
              <span className="hero-whisper-author">— {whisper.author}</span>
            </div>
            <a href="#wall" className="btn-pill" data-cursor="hover">
              <span>进入树洞墙</span>
              <ArrowDown size={13} strokeWidth={1.6} />
            </a>
          </div>
        )}

        <div className="hero-stats-row">
          <span>
            已有 <strong className="hero-stat-val">{notes.length}</strong> 份情绪被安放
          </span>
          <span>
            共鸣拥抱 <strong className="hero-stat-val">{totalHugs}</strong>
          </span>
          <button
            type="button"
            className="btn-pill"
            style={{ padding: '5px 12px 5px 7px', fontSize: 11 }}
            onClick={togglePicker}
            data-scene-trigger="true"
            data-cursor="hover"
          >
            <img
              src={resolveSceneUrl(scene.image)}
              alt=""
              aria-hidden="true"
              style={{
                width: 16,
                height: 16,
                borderRadius: '50%',
                objectFit: 'cover',
                border: '1px solid var(--hairline-strong)',
              }}
            />
            <span>场景：{scene.name} · 切换</span>
          </button>
          <button
            type="button"
            className="btn-pill"
            style={{ padding: '5px 12px', fontSize: 11 }}
            onClick={onOpenMusic}
            data-player-trigger="true"
            data-cursor="hover"
          >
            <AudioLines size={12.5} strokeWidth={1.6} />
            <span>正在伴随：{currentTrack.name} · 打开控制器</span>
          </button>
        </div>
      </div>
    </section>
  );
}
