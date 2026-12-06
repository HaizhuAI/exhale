import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';
import './ObsidianHalo.css';

interface ObsidianHaloLayerProps {
  active: boolean;
  onActiveChange?: (ready: boolean) => void;
}

interface DustSpec {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  alpha: number;
  phase: number;
}

export function ObsidianHaloLayer({ active, onActiveChange }: ObsidianHaloLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  useEffect(() => {
    onActiveChangeRef.current?.(active && ready);
  }, [active, ready]);

  useEffect(() => {
    if (!active) {
      setReady(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ro = new ResizeObserver(resize);
    ro.observe(document.documentElement);

    const specs: DustSpec[] = Array.from({ length: isMobile ? 16 : 28 }, (_, i) => ({
      x: ((i * 97.3) % 100) / 100,
      y: ((i * 53.7) % 100) / 100,
      r: 0.65 + (i % 3) * 0.45,
      vy: 0.008 + (i % 4) * 0.003,
      vx: ((i % 2 === 0 ? 1 : -1) * 0.002),
      alpha: 0.14 + (i % 5) * 0.06,
      phase: i * 0.7,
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

    let smoothEnergy = 0;
    let rafId = 0;
    let lastTime = performance.now();
    let markedReady = false;

    const renderFrame = (now: number) => {
      if (document.hidden && markedReady) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = reducedMotion ? 1.8 : now * 0.001;

      smoothX += (mouseX - smoothX) * 0.04;
      smoothY += (mouseY - smoothY) * 0.04;
      const rawEnergy = engine.getEnergy();
      smoothEnergy += (rawEnergy - smoothEnergy) * 0.12;

      // 1. Deep obsidian base & soft slate/violet upper dome glow
      ctx.fillStyle = '#040407';
      ctx.fillRect(0, 0, width, height);

      const domeGrad = ctx.createRadialGradient(
        width * (0.5 + (smoothX - 0.5) * 0.08),
        height * 0.34,
        0,
        width * 0.5,
        height * 0.4,
        Math.max(width, height) * 0.68,
      );
      domeGrad.addColorStop(0, `rgba(42, 34, 68, ${(0.24 + smoothEnergy * 0.12).toFixed(3)})`);
      domeGrad.addColorStop(0.5, 'rgba(16, 18, 32, 0.14)');
      domeGrad.addColorStop(1, 'rgba(4, 4, 7, 0)');
      ctx.fillStyle = domeGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Diagonal volumetric prism veil (beam.mov motif)
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      const driftShift = Math.sin(t * 0.18) * width * 0.07;
      ctx.translate(width * 0.56 + driftShift, height * 0.48);
      ctx.rotate(-0.58);
      const beamAlpha = 0.042 + smoothEnergy * 0.042;
      const veilGrad = ctx.createLinearGradient(-width * 0.18, 0, width * 0.18, 0);
      veilGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      veilGrad.addColorStop(0.28, `rgba(245, 184, 135, ${(beamAlpha * 0.65).toFixed(3)})`);
      veilGrad.addColorStop(0.5, `rgba(156, 124, 244, ${(beamAlpha * 1.1).toFixed(3)})`);
      veilGrad.addColorStop(0.74, `rgba(116, 204, 248, ${(beamAlpha * 0.9).toFixed(3)})`);
      veilGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = veilGrad;
      ctx.fillRect(-width * 0.22, -height * 1.2, width * 0.44, height * 2.4);
      ctx.restore();

      // 3. Whisper-faint concentric aperture rings (rings.mov motif)
      const ringCx = width * 0.74 + (smoothX - 0.5) * -18;
      const ringCy = height * 0.34 + (smoothY - 0.5) * -12;
      const baseR = Math.min(width, height) * (0.2 + smoothEnergy * 0.025);
      for (let i = 0; i < 4; i++) {
        const rr = baseR + i * Math.min(width, height) * 0.11;
        ctx.strokeStyle = `rgba(225, 226, 248, ${(0.048 - i * 0.008).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(ringCx, ringCy, rr, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 4. Luminous sweeping horizon arc (halo.mov motif) + white-hot comet spark
      const px = (smoothX - 0.5) * 26;
      const py = (smoothY - 0.5) * 18;
      const p0x = -0.04 * width;
      const p0y = 0.59 * height;
      const p1x = 0.5 * width + px;
      const p1y = 0.23 * height + py + Math.sin(t * 0.28) * 6;
      const p2x = 1.04 * width;
      const p2y = 0.54 * height;

      const arcGrad = ctx.createLinearGradient(0, 0, width, 0);
      arcGrad.addColorStop(0, 'rgba(245, 184, 135, 0)');
      arcGrad.addColorStop(0.14, '#f5b887');
      arcGrad.addColorStop(0.38, '#e87aa4');
      arcGrad.addColorStop(0.66, '#9c7cf4');
      arcGrad.addColorStop(0.88, '#74ccf8');
      arcGrad.addColorStop(1, 'rgba(116, 204, 248, 0)');

      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.lineCap = 'round';

      // Soft outer bloom pass
      ctx.strokeStyle = arcGrad;
      ctx.globalAlpha = 0.19 + smoothEnergy * 0.12;
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(p0x, p0y);
      ctx.quadraticCurveTo(p1x, p1y, p2x, p2y);
      ctx.stroke();

      // Inner halo pass
      ctx.globalAlpha = 0.42 + smoothEnergy * 0.16;
      ctx.lineWidth = 5;
      ctx.stroke();

      // Razor-sharp core hairline arc
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      // Moving specular comet head along curve parameter u in [0, 1]
      const u = (t * 0.055 + 0.58) % 1;
      const omt = 1 - u;
      const sparkX = omt * omt * p0x + 2 * omt * u * p1x + u * u * p2x;
      const sparkY = omt * omt * p0y + 2 * omt * u * p1y + u * u * p2y;
      const edgeVisibility = Math.pow(Math.sin(Math.PI * u), 0.7);

      const sparkGrad = ctx.createRadialGradient(sparkX, sparkY, 0, sparkX, sparkY, 34);
      sparkGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
      sparkGrad.addColorStop(0.18, 'rgba(230, 224, 255, 0.65)');
      sparkGrad.addColorStop(0.5, 'rgba(156, 124, 244, 0.2)');
      sparkGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');

      ctx.globalAlpha = edgeVisibility * (0.88 + smoothEnergy * 0.12);
      ctx.fillStyle = sparkGrad;
      ctx.beginPath();
      ctx.arc(sparkX, sparkY, 34, 0, Math.PI * 2);
      ctx.fill();

      // Tiny crisp 4-point optical diffraction cross on comet spark
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.55 * edgeVisibility).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sparkX - 24, sparkY);
      ctx.lineTo(sparkX + 24, sparkY);
      ctx.moveTo(sparkX, sparkY - 18);
      ctx.lineTo(sparkX, sparkY + 18);
      ctx.stroke();

      ctx.restore();

      // 5. Sparse tranquil stardust specks
      for (let i = 0; i < specs.length; i++) {
        const sp = specs[i];
        if (!reducedMotion) {
          sp.y -= sp.vy * dt * (1 + smoothEnergy);
          sp.x += sp.vx * dt;
          if (sp.y < -0.02) sp.y = 1.02;
          if (sp.x < -0.02) sp.x = 1.02;
          if (sp.x > 1.02) sp.x = -0.02;
        }
        const twinkle = 0.58 + Math.sin(t * 1.4 + sp.phase) * 0.42;
        ctx.fillStyle = `rgba(234, 232, 255, ${(sp.alpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(sp.x * width, sp.y * height, sp.r, 0, Math.PI * 2);
        ctx.fill();
      }

      if (!markedReady) {
        markedReady = true;
        setReady(true);
      }

      if (!reducedMotion) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    const onVisibility = () => {
      if (!document.hidden && !reducedMotion && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [active]);

  if (!active) return null;

  return (
    <div
      className={`obsidian-halo-layer ${ready ? 'is-active' : ''}`}
      data-halo-ready={ready ? 'true' : 'false'}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="obsidian-halo-canvas" />
    </div>
  );
}
