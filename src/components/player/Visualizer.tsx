import { useEffect, useRef } from 'react';
import { engine } from '../../audio/engine';

interface VisualizerProps {
  isPlaying: boolean;
  isExternalUrlActive: boolean;
  bars?: number;
  width?: number;
  height?: number;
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

    const render = (now: number) => {
      ctx.clearRect(0, 0, width, height);
      const hasLive = isPlaying && !isExternalUrlActive && engine.getFrequencyData(freqBuf);
      const hue = getComputedStyle(document.documentElement).getPropertyValue('--accent-h').trim() || '190';
      const step = width / bars;
      const barW = Math.max(1.5, step * 0.52);

      for (let i = 0; i < bars; i++) {
        let level = 0.08;
        if (hasLive) {
          const bin = Math.min(freqBuf.length - 1, Math.floor((i / bars) * 96));
          level = Math.max(0.1, freqBuf[bin] / 255);
        } else if (isPlaying) {
          // Gentle fallback breathing wave for cross-origin external URLs
          const t = now * 0.004;
          level = 0.25 + 0.55 * Math.abs(Math.sin(t + i * 0.38)) * (0.6 + 0.4 * Math.cos(t * 0.5 + i));
        }

        const bh = Math.max(2, level * height);
        const x = i * step;
        const y = (height - bh) / 2;
        const isLight = document.documentElement.dataset.theme === 'light';
        const lightness = isLight ? '36%' : '68%';
        ctx.fillStyle = `hsla(${hue}, 64%, ${lightness}, ${isPlaying ? 0.85 : 0.35})`;
        ctx.fillRect(x, y, barW, bh);
      }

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
