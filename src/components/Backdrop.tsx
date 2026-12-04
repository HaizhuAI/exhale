import { useEffect, useRef } from 'react';
import { engine } from '../audio/engine';
import { usePlayer } from '../audio/PlayerContext';

interface BlobNode {
  bx: number;
  by: number;
  vx: number;
  vy: number;
  radiusRatio: number;
  hueOffset: number;
  phase: number;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
  phase: number;
}

export function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { currentTrack } = usePlayer();
  const targetHueRef = useRef(currentTrack.hue);

  useEffect(() => {
    targetHueRef.current = currentTrack.hue;
  }, [currentTrack.hue]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const particleCount = reducedMotion ? 16 : isMobile ? 36 : 72;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(document.documentElement);

    const blobs: BlobNode[] = [
      { bx: 0.24, by: 0.24, vx: 0.014, vy: 0.011, radiusRatio: 0.46, hueOffset: 0, phase: 0 },
      { bx: 0.78, by: 0.34, vx: -0.011, vy: 0.016, radiusRatio: 0.42, hueOffset: 18, phase: 1.7 },
      { bx: 0.52, by: 0.8, vx: 0.009, vy: -0.013, radiusRatio: 0.48, hueOffset: -16, phase: 3.1 },
      { bx: 0.16, by: 0.72, vx: 0.012, vy: -0.008, radiusRatio: 0.34, hueOffset: 30, phase: 4.5 },
    ];

    const particles: DustParticle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.2,
      vy: -0.1 - Math.random() * 0.22,
      r: 0.65 + Math.random() * 1.4,
      alpha: 0.12 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
    }));

    let mouseX = 0.5;
    let mouseY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;

    const onPointerMove = (e: PointerEvent) => {
      mouseX = e.clientX / Math.max(1, width);
      mouseY = e.clientY / Math.max(1, height);
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let currentHue = targetHueRef.current;
    let smoothEnergy = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const draw = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const t = now * 0.001;

      let hueDiff = targetHueRef.current - currentHue;
      if (hueDiff > 180) hueDiff -= 360;
      if (hueDiff < -180) hueDiff += 360;
      currentHue = (currentHue + hueDiff * Math.min(1, dt * 1.8) + 360) % 360;

      smoothX += (mouseX - smoothX) * 0.04;
      smoothY += (mouseY - smoothY) * 0.04;
      const rawEnergy = engine.getEnergy();
      smoothEnergy += (rawEnergy - smoothEnergy) * 0.12;

      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = '#07070a';
      ctx.fillRect(0, 0, width, height);

      const minDim = Math.max(width, height);
      const pointerShiftX = (smoothX - 0.5) * 80;
      const pointerShiftY = (smoothY - 0.5) * 60;

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      for (const b of blobs) {
        const driftX = reducedMotion ? 0 : Math.sin(t * 0.16 + b.phase) * 0.08;
        const driftY = reducedMotion ? 0 : Math.cos(t * 0.14 + b.phase * 1.3) * 0.07;
        const cx = (b.bx + driftX) * width + pointerShiftX * (b.hueOffset === 0 ? 1 : 0.5);
        const cy = (b.by + driftY) * height + pointerShiftY * (b.hueOffset === 0 ? 1 : 0.5);
        const radius = minDim * b.radiusRatio * (1 + smoothEnergy * 0.18);

        const hue = (currentHue + b.hueOffset + 360) % 360;
        const alpha = 0.095 + smoothEnergy * 0.08;

        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
        grad.addColorStop(0, `hsla(${hue}, 56%, 52%, ${alpha.toFixed(3)})`);
        grad.addColorStop(0.45, `hsla(${hue}, 48%, 38%, ${(alpha * 0.42).toFixed(3)})`);
        grad.addColorStop(1, `hsla(${hue}, 45%, 24%, 0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      for (const p of particles) {
        if (!reducedMotion) {
          p.x += p.vx * (1 + smoothEnergy * 1.4);
          p.y += p.vy * (1 + smoothEnergy * 1.4);
          if (p.y < -10) p.y = height + 10;
          if (p.x < -10) p.x = width + 10;
          if (p.x > width + 10) p.x = -10;
        }
        const twinkle = 0.7 + Math.sin(t * 1.3 + p.phase) * 0.3;
        const a = Math.min(0.75, p.alpha * twinkle + smoothEnergy * 0.22);
        ctx.fillStyle = `hsla(${currentHue}, 60%, 76%, ${a.toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r * (1 + smoothEnergy * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = requestAnimationFrame(draw);
    };

    const onVisibility = () => {
      if (!document.hidden && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(draw);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
}
