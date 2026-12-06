import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';
import { RainRenderer } from './RainRenderer';
import { RainSimulation } from './RainSimulation';
import './RainGlass.css';

interface RainGlassLayerProps {
  active: boolean;
  imageSrc: string;
  fallbackImageSrc: string;
  onActiveChange?: (ready: boolean) => void;
}

export function RainGlassLayer({
  active,
  imageSrc,
  fallbackImageSrc,
  onActiveChange,
}: RainGlassLayerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [webglReady, setWebglReady] = useState(false);
  const onActiveChangeRef = useRef(onActiveChange);
  onActiveChangeRef.current = onActiveChange;

  useEffect(() => {
    onActiveChangeRef.current?.(active && webglReady);
  }, [active, webglReady]);

  useEffect(() => {
    if (!active) {
      setWebglReady(false);
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;

    let renderer: RainRenderer | null = null;
    try {
      renderer = new RainRenderer(canvas);
    } catch {
      // Fallback gracefully to Backdrop's <img> + 2D Canvas rain streaks
      setWebglReady(false);
      return;
    }

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const sim = new RainSimulation(isMobile);

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const handleResize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      renderer?.resize(width, height, dpr);
    };
    handleResize();

    const ro = new ResizeObserver(handleResize);
    ro.observe(document.documentElement);

    let cancelled = false;
    const bgImg = new Image();
    bgImg.crossOrigin = 'anonymous';
    let triedFallback = false;
    bgImg.onload = () => {
      if (cancelled) return;
      renderer?.setBackgroundImage(bgImg);
      setWebglReady(true);
    };
    bgImg.onerror = () => {
      if (cancelled) return;
      if (!triedFallback && fallbackImageSrc && fallbackImageSrc !== imageSrc) {
        triedFallback = true;
        bgImg.src = fallbackImageSrc;
      }
    };
    bgImg.src = imageSrc;

    let pointerX = 0.5;
    let pointerY = 0.5;
    let smoothX = 0.5;
    let smoothY = 0.5;
    let pointerSpeed = 0;
    let lastMoveTime = 0;

    const onPointerMove = (e: PointerEvent) => {
      const nx = e.clientX / Math.max(1, width);
      const ny = e.clientY / Math.max(1, height);
      const dist = Math.hypot(nx - pointerX, ny - pointerY);
      pointerX = nx;
      pointerY = ny;
      pointerSpeed = Math.min(1, dist * 16);
      lastMoveTime = performance.now();
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    let smoothEnergy = 0;
    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      if (document.hidden || cancelled) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      smoothX += (pointerX - smoothX) * 0.05;
      smoothY += (pointerY - smoothY) * 0.05;
      pointerSpeed = Math.max(0, pointerSpeed - dt * 2.5);
      const pointerActive = now - lastMoveTime < 220;

      const rawEnergy = engine.getEnergy();
      smoothEnergy += (rawEnergy - smoothEnergy) * 0.12;

      sim.step(dt, {
        aspect: width / Math.max(1, height),
        reducedMotion,
        audioEnergy: smoothEnergy,
        pointerX,
        pointerY,
        pointerSpeed,
        pointerActive,
      });

      const px = (smoothX - 0.5) * -0.012;
      const py = (smoothY - 0.5) * 0.008;
      renderer?.render(sim, now * 0.001, smoothEnergy, px, py);

      rafId = requestAnimationFrame(tick);
    };

    const onVisibility = () => {
      if (!document.hidden && !cancelled && rafId === 0) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer?.dispose();
    };
  }, [active, fallbackImageSrc, imageSrc]);

  if (!active) return null;

  return (
    <div
      className={`rain-glass-layer ${webglReady ? 'is-active' : ''}`}
      data-webgl-ready={webglReady ? 'true' : 'false'}
      aria-hidden="true"
    >
      <canvas ref={canvasRef} className="rain-glass-canvas" />
    </div>
  );
}
