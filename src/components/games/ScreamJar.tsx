import { Wind } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';

export function ScreamJar() {
  const [fill, setFill] = useState(0);
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [micActive, setMicActive] = useState(false);
  const [micDenied, setMicDenied] = useState(false);
  const [released, setReleased] = useState(false);
  const [holding, setHolding] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef(0);
  const holdingRef = useRef(false);

  useEffect(() => {
    holdingRef.current = holding;
  }, [holding]);

  const stopMic = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close().catch(() => {});
      micCtxRef.current = null;
    }
    analyserRef.current = null;
    setMicActive(false);
  }, []);

  // Prevent Spacebar from toggling background music while inside ScreamJar
  useEffect(() => {
    document.body.dataset.gameSpace = 'true';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' && !e.repeat) {
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag !== 'INPUT' && tag !== 'TEXTAREA') {
          e.preventDefault();
          setHolding(true);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setHolding(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      delete document.body.dataset.gameSpace;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      stopMic();
      cancelAnimationFrame(rafRef.current);
    };
  }, [stopMic]);

  const enableMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const actx = new AudioCtx();
      const src = actx.createMediaStreamSource(stream);
      const analyser = actx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);

      streamRef.current = stream;
      micCtxRef.current = actx;
      analyserRef.current = analyser;
      setMicDenied(false);
      setMicActive(true);
    } catch {
      setMicDenied(true);
      setMicActive(false);
    }
  };

  useEffect(() => {
    const buf = new Uint8Array(128);
    let lastTime = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTime) / 1000));
      lastTime = now;
      let currentLevel = 0;
      if (analyserRef.current && micActive) {
        analyserRef.current.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i++) {
          const v = (buf[i] - 128) / 128;
          sumSq += v * v;
        }
        const rms = Math.sqrt(sumSq / buf.length);
        currentLevel = Math.min(1, rms * 4.5);
      } else if (holdingRef.current) {
        currentLevel = 0.78;
      }

      setVolumeLevel(currentLevel);

      if (!released) {
        setFill((prev) => {
          if (currentLevel > 0.14) {
            const next = Math.min(100, prev + currentLevel * dt * 52);
            if (next >= 100) {
              setReleased(true);
              engine.sfx.shatter();
            }
            return next;
          }
          return Math.max(0, prev - dt * 5);
        });
      }

      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [micActive, released]);

  const resetJar = () => {
    setFill(0);
    setReleased(false);
    setHolding(false);
  };

  return (
    <div className="jar-stage">
      <div className="jar-vessel" aria-label={`情绪蓄力罐进度 ${Math.round(fill)}%`}>
        <div
          className="jar-liquid"
          style={{
            height: `${released ? 0 : fill}%`,
          }}
        />
        {released && (
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexDirection: 'column',
              gap: 6,
              color: 'var(--accent)',
              fontFamily: 'var(--font-serif)',
              fontSize: 22,
            }}
          >
            <Wind size={22} strokeWidth={1.4} />
            <span>释放完毕</span>
          </div>
        )}
      </div>

      <div>
        <div className="mono-label">
          罐内积蓄度 · {Math.round(fill)}%
        </div>
        <div className="jar-meter">
          <div className="jar-meter-fill" style={{ width: `${Math.round(volumeLevel * 100)}%` }} />
        </div>
        <p style={{ fontSize: 13.5, color: 'var(--muted)', margin: '0 0 18px' }}>
          {micDenied
            ? '未能使用麦克风，你可以直接长按下方按钮或键盘空格键把压力注入罐子。'
            : '可以点击开启麦克风大喊一声，也可以直接按住下方蓄力按钮或空格键直到罐子满溢碎裂。'}
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
          <button
            type="button"
            className={`btn-pill ${micActive ? 'is-active' : ''}`}
            onClick={() => void enableMic()}
            data-cursor="hover"
          >
            {micActive ? '停止麦克风' : '开启麦克风喊出来'}
          </button>

          <button
            type="button"
            className={`btn-pill ${holding ? 'is-primary' : ''}`}
            onPointerDown={() => setHolding(true)}
            onPointerUp={() => setHolding(false)}
            onPointerLeave={() => setHolding(false)}
            disabled={released}
            data-cursor="hover"
          >
            {holding ? '正在蓄力释放…' : '按住蓄力 / 空格键'}
          </button>

          {released && (
            <button type="button" className="btn-pill is-primary" onClick={resetJar} data-cursor="hover">
              再装一罐
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
