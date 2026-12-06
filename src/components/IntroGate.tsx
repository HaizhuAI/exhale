import { Headphones, Play } from 'lucide-react';
import { useEffect, useState } from 'react';
import './IntroGate.css';

interface IntroGateProps {
  onEnter: (withAudio: boolean) => Promise<void> | void;
}

const BLUEPRINT_PARTICLES = [
  { left: '14%', top: '26%', delay: '0s' },
  { left: '28%', top: '68%', delay: '0.7s' },
  { left: '49%', top: '18%', delay: '1.4s' },
  { left: '66%', top: '76%', delay: '0.4s' },
  { left: '83%', top: '34%', delay: '1.8s' },
  { left: '72%', top: '14%', delay: '2.2s' },
];

export function IntroGate({ onEnter }: IntroGateProps) {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [phase, setPhase] = useState<1 | 2 | 3>(prefersReduced ? 3 : 1);
  const [exiting, setExiting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    document.body.classList.add('gate-locked');
    return () => {
      document.body.classList.remove('gate-locked');
    };
  }, []);

  useEffect(() => {
    if (prefersReduced) return;
    const t1 = window.setTimeout(() => setPhase(2), 2500);
    const t2 = window.setTimeout(() => setPhase(3), 4500);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [prefersReduced]);

  const handleEnter = async (withAudio: boolean) => {
    if (exiting) return;
    setExiting(true);
    await onEnter(withAudio);
    window.setTimeout(() => {
      document.body.classList.remove('gate-locked');
      setDone(true);
    }, 900);
  };

  if (done) return null;

  return (
    <div
      className={`intro-gate ${exiting ? 'is-exiting' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="欢迎进入 EXHALE 情绪释放空间"
    >
      <div className="intro-meta-corner">
        <span className="intro-meta-dot" />
        <span>EXHALE // WIREFRAME_01</span>
      </div>

      {phase < 3 && (
        <button
          type="button"
          className="intro-skip"
          onClick={() => setPhase(3)}
          data-cursor="hover"
        >
          跳过动画
        </button>
      )}

      <div className="intro-perspective">
        <div className={`intro-stage ${phase === 3 ? 'is-flat' : ''}`}>
          <div className="intro-floor" aria-hidden="true" />

          {BLUEPRINT_PARTICLES.map((p, idx) => (
            <span
              key={idx}
              className="intro-particle"
              aria-hidden="true"
              style={{ left: p.left, top: p.top, animationDelay: p.delay }}
            />
          ))}

          {/* Blueprint Wireframe SVG */}
          <svg
            className="intro-wireframe"
            viewBox="0 0 900 580"
            preserveAspectRatio="xMidYMid meet"
            aria-hidden="true"
          >
            {/* Outer frame */}
            <rect className="wire-stroke d1" x="40" y="34" width="820" height="512" rx="14" />
            {/* Top nav rail */}
            <line className="wire-stroke d1" x1="40" y1="84" x2="860" y2="84" />
            <circle className="wire-stroke d2" cx="76" cy="59" r="9" />
            <line className="wire-stroke d2" x1="330" y1="59" x2="570" y2="59" />

            {/* Hero title frame */}
            <rect className="wire-stroke d2" x="100" y="116" width="390" height="124" rx="10" />
            <line className="wire-stroke d3" x1="126" y1="156" x2="360" y2="156" />
            <line className="wire-stroke d3" x1="126" y1="186" x2="290" y2="186" />

            {/* 6 Note Card wireframes */}
            <rect className="wire-stroke d3" x="100" y="268" width="218" height="106" rx="10" />
            <rect className="wire-stroke d3" x="340" y="268" width="218" height="122" rx="10" />
            <rect className="wire-stroke d4" x="580" y="182" width="220" height="186" rx="10" />
            <rect className="wire-stroke d4" x="100" y="392" width="218" height="84" rx="10" />
            <rect className="wire-stroke d4" x="340" y="406" width="218" height="70" rx="10" />
            <rect className="wire-stroke d5" x="580" y="384" width="220" height="92" rx="10" />

            {/* Floating circular player orb wireframe */}
            <circle className="wire-stroke d5" cx="816" cy="508" r="22" />
            <circle className="wire-stroke d5" cx="816" cy="508" r="10" />

            {/* Dimension annotations & crosshairs */}
            <g
              className="wire-annot"
              style={{ fill: 'var(--muted)' }}
              fontFamily="JetBrains Mono, monospace"
              fontSize="10"
            >
              <line x1="40" y1="18" x2="860" y2="18" style={{ stroke: 'var(--hairline-strong)' }} strokeWidth="0.8" />
              <line x1="40" y1="12" x2="40" y2="24" style={{ stroke: 'var(--hairline-strong)' }} strokeWidth="0.8" />
              <line x1="860" y1="12" x2="860" y2="24" style={{ stroke: 'var(--hairline-strong)' }} strokeWidth="0.8" />
              <text x="435" y="14" textAnchor="middle">1440</text>

              <text x="580" y="168">NOTE_06</text>
              <text x="100" y="256">↔ 320</text>
            </g>
            <g
              className="wire-annot d2"
              style={{ fill: 'var(--muted)' }}
              fontFamily="JetBrains Mono, monospace"
              fontSize="10"
            >
              <text x="720" y="114">y: 0.618</text>
              <text x="668" y="512">AUDIO_ORB // 56×56</text>
            </g>
          </svg>

          {/* Mirrored wireframe reflection */}
          <div className="intro-reflection" aria-hidden="true">
            <svg width="100%" height="100%" viewBox="0 0 900 260" preserveAspectRatio="none">
              <rect
                x="40"
                y="12"
                width="820"
                height="220"
                rx="14"
                fill="none"
                stroke="hsla(var(--accent-h), 80%, 65%, 0.55)"
                strokeWidth="1.2"
              />
              <rect
                x="100"
                y="40"
                width="218"
                height="96"
                rx="10"
                fill="none"
                stroke="hsla(var(--accent-h), 80%, 65%, 0.4)"
              />
              <rect
                x="340"
                y="40"
                width="218"
                height="112"
                rx="10"
                fill="none"
                stroke="hsla(var(--accent-h), 80%, 65%, 0.4)"
              />
              <rect
                x="580"
                y="40"
                width="220"
                height="130"
                rx="10"
                fill="none"
                stroke="hsla(var(--accent-h), 80%, 65%, 0.4)"
              />
            </svg>
          </div>

          {/* Phase 2 Rising Dense Glass Blocks */}
          <div className="intro-blocks" aria-hidden="true">
            <div className={`glass-block glass-block-title ${phase >= 2 ? 'is-risen' : ''}`}>
              <span className="gb-kicker">00 // SANCTUARY</span>
              <span className="gb-body">EXHALE · 呼出</span>
            </div>
            <div className={`glass-block glass-block-note ${phase >= 2 ? 'is-risen' : ''}`}>
              <span className="gb-kicker">NOTE #0421</span>
              <span className="gb-note-text">“把未说出口的疲惫与微光，安静地停靠在这里。”</span>
            </div>
            <div className={`glass-block glass-block-play ${phase >= 2 ? 'is-risen' : ''}`}>
              <span className="gb-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Play size={10} fill="currentColor" strokeWidth={0} />
                <span>AMBIENT_AUDIO</span>
              </span>
              <span className="gb-kicker">READY</span>
            </div>
          </div>
        </div>

        {/* Phase 3 Final Portal UI */}
        <div className={`intro-final ${phase === 3 ? 'is-ready' : ''}`}>
          <h1 className="intro-title">EXHALE</h1>
          <div className="intro-title-cn">呼 出</div>
          <p className="intro-tagline">把说不出口的，交给这里。</p>
          <div className="intro-cta-wrap">
            <span className="intro-cta-ring" aria-hidden="true" />
            <button
              type="button"
              className="intro-cta beam-pill"
              onClick={() => void handleEnter(true)}
              data-cursor="hover"
            >
              <Headphones size={16} strokeWidth={1.6} />
              <span>戴上耳机 · 进入</span>
            </button>
          </div>
          <button
            type="button"
            className="intro-mute-link"
            onClick={() => void handleEnter(false)}
            data-cursor="hover"
          >
            静音进入
          </button>
        </div>
      </div>
    </div>
  );
}
