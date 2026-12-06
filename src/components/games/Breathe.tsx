import { useEffect, useId, useRef, useState } from 'react';
import { engine } from '../../audio/engine';
import { useScene } from '../../lib/SceneContext';

type ModeKey = '478' | 'box';

interface PhaseDef {
  label: string;
  en: string;
  seconds: number;
  freq: number;
  scaleFrom: number;
  scaleTo: number;
}

const MODES: Record<ModeKey, { title: string; phases: PhaseDef[] }> = {
  '478': {
    title: '4-7-8 舒缓呼吸',
    phases: [
      { label: '吸气', en: 'INHALE', seconds: 4, freq: 261.63, scaleFrom: 0.58, scaleTo: 1.0 },
      { label: '屏住', en: 'HOLD', seconds: 7, freq: 329.63, scaleFrom: 1.0, scaleTo: 1.0 },
      { label: '呼气', en: 'EXHALE', seconds: 8, freq: 196.0, scaleFrom: 1.0, scaleTo: 0.58 },
    ],
  },
  box: {
    title: '方形呼吸 4-4-4-4',
    phases: [
      { label: '吸气', en: 'INHALE', seconds: 4, freq: 261.63, scaleFrom: 0.58, scaleTo: 1.0 },
      { label: '屏住', en: 'HOLD', seconds: 4, freq: 329.63, scaleFrom: 1.0, scaleTo: 1.0 },
      { label: '呼气', en: 'EXHALE', seconds: 4, freq: 196.0, scaleFrom: 1.0, scaleTo: 0.58 },
      { label: '屏住', en: 'REST', seconds: 4, freq: 174.61, scaleFrom: 0.58, scaleTo: 0.58 },
    ],
  },
};

const TICK_ANGLES = Array.from({ length: 60 }, (_, i) => i * 6);
const RING_R = 95;
const RING_CIRC = 2 * Math.PI * RING_R;

function easeInOutSine(x: number): number {
  return -(Math.cos(Math.PI * Math.max(0, Math.min(1, x))) - 1) / 2;
}

export function Breathe() {
  const { scene } = useScene();
  const isLight = scene.theme === 'light';
  const gradId = useId().replace(/:/g, '');

  const [mode, setMode] = useState<ModeKey>('478');
  const [running, setRunning] = useState(true);
  const [toneOn, setToneOn] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [elapsedInPhase, setElapsedInPhase] = useState(0);
  const [cycles, setCycles] = useState(0);

  const phases = MODES[mode].phases;
  const currentPhase = phases[phaseIdx % phases.length];

  const stateRef = useRef({ phaseIdx, elapsed: elapsedInPhase, toneOn });
  stateRef.current.toneOn = toneOn;

  useEffect(() => {
    stateRef.current.phaseIdx = 0;
    stateRef.current.elapsed = 0;
    setPhaseIdx(0);
    setElapsedInPhase(0);
  }, [mode]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.001, (now - last) / 1000));
      last = now;

      let nextElapsed = stateRef.current.elapsed + dt;
      let idx = stateRef.current.phaseIdx;
      const p = phases[idx % phases.length];

      if (nextElapsed >= p.seconds) {
        nextElapsed = 0;
        idx = (idx + 1) % phases.length;
        stateRef.current.phaseIdx = idx;
        setPhaseIdx(idx);
        if (idx === 0) {
          setCycles((c) => c + 1);
        }
        if (stateRef.current.toneOn) {
          engine.sfx.breatheTone(phases[idx].freq, 1.0);
        }
      }

      stateRef.current.elapsed = nextElapsed;
      setElapsedInPhase(nextElapsed);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [running, phases]);

  const progress = Math.min(1, elapsedInPhase / currentPhase.seconds);
  const eased = easeInOutSine(progress);
  const scale =
    currentPhase.scaleFrom + (currentPhase.scaleTo - currentPhase.scaleFrom) * eased;
  const remaining = Math.max(1, Math.ceil(currentPhase.seconds - elapsedInPhase));

  // Total cycle angle across all phases so the ring smoothly completes full circles
  const totalSec = phases.reduce((s, p) => s + p.seconds, 0);
  const completedSec =
    phases.slice(0, phaseIdx).reduce((s, p) => s + p.seconds, 0) + elapsedInPhase;
  const cycleProgress = Math.min(1, Math.max(0.005, completedSec / Math.max(1, totalSec)));
  const dashOffset = RING_CIRC * (1 - cycleProgress);

  const headAngleDeg = cycleProgress * 360;
  const headRad = ((headAngleDeg - 90) * Math.PI) / 180;
  const sparkX = 130 + RING_R * Math.cos(headRad);
  const sparkY = 130 + RING_R * Math.sin(headRad);

  return (
    <div>
      <div className="game-stage-bar">
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className={`btn-pill ${mode === '478' ? 'is-active' : ''}`}
            onClick={() => setMode('478')}
            data-cursor="hover"
          >
            4-7-8 呼吸
          </button>
          <button
            type="button"
            className={`btn-pill ${mode === 'box' ? 'is-active' : ''}`}
            onClick={() => setMode('box')}
            data-cursor="hover"
          >
            方形呼吸 4-4-4-4
          </button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className={`btn-pill ${toneOn ? 'is-active' : ''}`}
            onClick={() => setToneOn((t) => !t)}
            data-cursor="hover"
          >
            引导音：{toneOn ? '开' : '关'}
          </button>
          <button
            type="button"
            className="btn-pill is-primary beam-pill"
            onClick={() => setRunning((r) => !r)}
            data-cursor="hover"
          >
            {running ? '暂停' : '继续'}
          </button>
        </div>
      </div>

      <div className="breathe-stage">
        <div className="breathe-dial-shell">
          <div
            className="breathe-aura-circle"
            style={{ transform: `scale(${scale.toFixed(3)})` }}
            aria-hidden="true"
          />

          <svg className="breathe-dial-svg" viewBox="0 0 260 260" aria-hidden="true">
            <defs>
              <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                {isLight ? (
                  <>
                    <stop offset="0%" stopColor="hsl(var(--accent-h), 48%, 32%)" />
                    <stop offset="50%" stopColor="hsl(calc(var(--accent-h) + 22), 54%, 44%)" />
                    <stop offset="100%" stopColor="hsl(var(--accent-h), 44%, 26%)" />
                  </>
                ) : (
                  <>
                    <stop offset="0%" stopColor="#f5b887" />
                    <stop offset="35%" stopColor="#e87aa4" />
                    <stop offset="70%" stopColor="#9c7cf4" />
                    <stop offset="100%" stopColor="#74ccf8" />
                  </>
                )}
              </linearGradient>
              <radialGradient id={`${gradId}-spark`}>
                <stop offset="0%" stopColor={isLight ? 'hsl(var(--accent-h), 44%, 28%)' : '#ffffff'} stopOpacity="1" />
                <stop offset="45%" stopColor={isLight ? 'hsl(var(--accent-h), 52%, 44%)' : '#c5a8ff'} stopOpacity="0.6" />
                <stop offset="100%" stopColor="#74ccf8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* 60 precision radial tick marks illuminated near the sweep head */}
            {TICK_ANGLES.map((deg) => {
              const rad = ((deg - 90) * Math.PI) / 180;
              const innerR = deg % 30 === 0 ? 107 : 110;
              const outerR = 117;
              const x1 = 130 + innerR * Math.cos(rad);
              const y1 = 130 + innerR * Math.sin(rad);
              const x2 = 130 + outerR * Math.cos(rad);
              const y2 = 130 + outerR * Math.sin(rad);
              let diff = Math.abs(deg - headAngleDeg);
              if (diff > 180) diff = 360 - diff;
              const near = Math.max(0, 1 - diff / 28);
              const strokeOpacity = isLight
                ? 0.16 + near * 0.68
                : 0.14 + near * 0.78;
              return (
                <line
                  key={deg}
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={near > 0.35 && !isLight ? '#ffffff' : 'currentColor'}
                  strokeWidth={deg % 30 === 0 ? 1.4 : 1}
                  strokeOpacity={strokeOpacity}
                />
              );
            })}

            {/* Subtle background hairline ring */}
            <circle
              cx="130"
              cy="130"
              r={RING_R}
              fill="none"
              stroke="currentColor"
              strokeOpacity="0.14"
              strokeWidth="1"
            />

            {/* Soft bloom halo arc & sharp iridescent progress arc */}
            <g transform="rotate(-90 130 130)">
              {!isLight && (
                <circle
                  cx="130"
                  cy="130"
                  r={RING_R}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth="8"
                  strokeOpacity="0.22"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRC}
                  strokeDashoffset={dashOffset}
                />
              )}
              <circle
                cx="130"
                cy="130"
                r={RING_R}
                fill="none"
                stroke={`url(#${gradId})`}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeDasharray={RING_CIRC}
                strokeDashoffset={dashOffset}
              />
            </g>

            {/* Leading white-hot comet spark on progress ring */}
            <circle cx={sparkX} cy={sparkY} r="10" fill={`url(#${gradId}-spark)`} />
            <circle
              cx={sparkX}
              cy={sparkY}
              r="2.4"
              fill={isLight ? 'hsl(var(--accent-h), 44%, 26%)' : '#ffffff'}
            />
          </svg>

          <div className="breathe-center-text">
            <div className="breathe-phase-label">{currentPhase.label}</div>
            <div className="breathe-seconds">{remaining}s</div>
            <div className="mono-label" style={{ marginTop: 4 }}>
              {currentPhase.en}
            </div>
          </div>
        </div>

        <div className="breathe-steps" aria-hidden="true">
          {phases.map((p, idx) => (
            <span key={`${p.en}-${idx}`} className={`breathe-step-pill ${idx === phaseIdx ? 'is-active' : ''}`}>
              {p.en}
            </span>
          ))}
        </div>

        <div className="mono-label">
          已完成 <strong style={{ color: 'var(--accent)' }}>{cycles}</strong> 轮深呼吸
        </div>
      </div>
    </div>
  );
}
