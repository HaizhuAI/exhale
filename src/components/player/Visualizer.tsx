import { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';

interface VisualizerProps {
  isPlaying: boolean;
  isExternalUrlActive: boolean;
  bars?: number;
  width?: number;
  height?: number;
}

function drawRoundedBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
) {
  const r = w * 0.5;
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, w, h);
  }
}

export function Visualizer({
  isPlaying,
  isExternalUrlActive,
  bars = 32,
  width = 112,
  height = 24,
}: VisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const freqBuf = new Uint8Array(new ArrayBuffer(512));
    let rafId = 0;

    const prismGrad = ctx.createLinearGradient(0, 0, width, 0);
    prismGrad.addColorStop(0, '#f5b887');
    prismGrad.addColorStop(0.34, '#e87aa4');
    prismGrad.addColorStop(0.68, '#9c7cf4');
    prismGrad.addColorStop(1, '#74ccf8');

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const hasLive = isPlaying && !isExternalUrlActive && engine.getFrequencyData(freqBuf);
      const hue =
        getComputedStyle(document.documentElement).getPropertyValue('--accent-h').trim() || '190';
      const isLight = document.documentElement.dataset.theme === 'light';
      const step = width / bars;
      const barW = Math.max(1.5, Math.min(3.0, step * 0.44));
      const t = now * 0.001;
      const playheadNorm = isPlaying ? (t * 0.18) % 1 : -1;

      for (let i = 0; i < bars; i++) {
        const u = i / Math.max(1, bars - 1);
        let level = 0.08;
        if (hasLive) {
          const bin = Math.min(freqBuf.length - 1, Math.floor((i / bars) * 96));
          level = Math.max(0.11, freqBuf[bin] / 255);
        } else if (isPlaying) {
          level =
            0.22 +
            0.55 *
              Math.abs(Math.sin(t * 2.8 + i * 0.36)) *
              (0.58 + 0.42 * Math.cos(t * 1.4 + i * 0.25));
        }

        const bh = Math.max(2.5, level * height);
        const x = i * step + (step - barW) * 0.5;
        const y = (height - bh) * 0.5;

        if (!isLight) {
          const nearPlayhead =
            playheadNorm >= 0 ? Math.max(0, 1 - Math.abs(u - playheadNorm) * 5.2) : 0;
          if (!isPlaying) {
            ctx.globalAlpha = 0.24;
            ctx.fillStyle = 'rgba(236, 236, 245, 0.9)';
          } else {
            ctx.globalAlpha = Math.min(0.98, 0.28 + level * 0.56 + nearPlayhead * 0.28);
            ctx.fillStyle = prismGrad;
          }
          drawRoundedBar(ctx, x, y, barW, bh);
        } else {
          ctx.globalAlpha = 1;
          ctx.fillStyle = `hsla(${hue}, 64%, 36%, ${isPlaying ? (0.42 + level * 0.46).toFixed(2) : 0.32})`;
          drawRoundedBar(ctx, x, y, barW, bh);
        }
      }

      ctx.globalAlpha = 1;
      if (isPlaying) {
        rafId = requestAnimationFrame(render);
      }
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, isExternalUrlActive, bars, width, height]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, maxWidth: '100%', height, display: 'block' }}
      aria-hidden="true"
    />
  );
}
