import { useEffect, useState } from 'react';
import { engine } from '../../audio/engine';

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
      { label: '吸气', en: 'INHALE', seconds: 4, freq: 261.63, scaleFrom: 0.56, scaleTo: 1.04 },
      { label: '屏住', en: 'HOLD', seconds: 7, freq: 329.63, scaleFrom: 1.04, scaleTo: 1.04 },
      { label: '呼气', en: 'EXHALE', seconds: 8, freq: 196.0, scaleFrom: 1.04, scaleTo: 0.56 },
    ],
  },
  box: {
    title: '方形呼吸 4-4-4-4',
    phases: [
      { label: '吸气', en: 'INHALE', seconds: 4, freq: 261.63, scaleFrom: 0.56, scaleTo: 1.04 },
      { label: '屏住', en: 'HOLD', seconds: 4, freq: 329.63, scaleFrom: 1.04, scaleTo: 1.04 },
      { label: '呼气', en: 'EXHALE', seconds: 4, freq: 196.0, scaleFrom: 1.04, scaleTo: 0.56 },
      { label: '屏住', en: 'REST', seconds: 4, freq: 174.61, scaleFrom: 0.56, scaleTo: 0.56 },
    ],
  },
};

export function Breathe() {
  const [mode, setMode] = useState<ModeKey>('478');
  const [running, setRunning] = useState(true);
  const [toneOn, setToneOn] = useState(true);
  const [phaseIdx, setPhaseIdx] = useState(0);
  const [elapsedInPhase, setElapsedInPhase] = useState(0);
  const [cycles, setCycles] = useState(0);

  const phases = MODES[mode].phases;
  const currentPhase = phases[phaseIdx % phases.length];

  useEffect(() => {
    setPhaseIdx(0);
    setElapsedInPhase(0);
  }, [mode]);

  useEffect(() => {
    if (!running) return;
    let last = performance.now();
    let timer = 0;

    const tick = () => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setElapsedInPhase((prev) => {
        const next = prev + dt;
        const p = phases[phaseIdx % phases.length];
        if (next >= p.seconds) {
          const nextIdx = (phaseIdx + 1) % phases.length;
          setPhaseIdx(nextIdx);
          if (nextIdx === 0) {
            setCycles((c) => c + 1);
          }
          if (toneOn) {
            engine.sfx.breatheTone(phases[nextIdx].freq, 1.0);
          }
          return 0;
        }
        return next;
      });
      timer = window.setTimeout(tick, 50);
    };

    timer = window.setTimeout(tick, 50);
    return () => window.clearTimeout(timer);
  }, [running, phaseIdx, phases, toneOn]);

  const progress = Math.min(1, elapsedInPhase / currentPhase.seconds);
  const scale =
    currentPhase.scaleFrom + (currentPhase.scaleTo - currentPhase.scaleFrom) * progress;
  const remaining = Math.max(1, Math.ceil(currentPhase.seconds - elapsedInPhase));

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
            className="btn-pill is-primary"
            onClick={() => setRunning((r) => !r)}
            data-cursor="hover"
          >
            {running ? '暂停' : '继续'}
          </button>
        </div>
      </div>

      <div className="breathe-stage">
        <div className="breathe-orb-outer">
          <div
            className="breathe-orb-circle"
            style={{ transform: `scale(${scale.toFixed(3)})` }}
          />
          <div className="breathe-center-text">
            <div className="breathe-phase-label">{currentPhase.label}</div>
            <div className="breathe-seconds">{remaining}s</div>
            <div className="mono-label" style={{ marginTop: 4 }}>
              {currentPhase.en}
            </div>
          </div>
        </div>

        <div className="mono-label">
          已完成 <strong style={{ color: 'var(--accent)' }}>{cycles}</strong> 轮深呼吸
        </div>
      </div>
    </div>
  );
}
