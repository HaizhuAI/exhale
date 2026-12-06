import { useEffect, useRef, useState } from 'react';
import { engine } from '../audio/engine';
import { useScene } from '../lib/SceneContext';
import { resolveSceneUrl, type ParticleMode, type SceneTheme } from '../lib/scenes';
import { ObsidianHaloLayer } from './halo/ObsidianHaloLayer';
import { RainGlassLayer } from './rain/RainGlassLayer';
import './Backdrop.css';

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  len: number;
  alpha: number;
  phase: number;
}

export function Backdrop() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const { scene, scenes } = useScene();
  const [rainGlassActive, setRainGlassActive] = useState(false);
  const [haloActive, setHaloActive] = useState(false);

  const isRainGlassScene = scene.backdropMode === 'rain-glass';
  const isObsidianHaloScene = scene.backdropMode === 'obsidian-halo';

  const sceneStateRef = useRef<{
    hue: number;
    theme: SceneTheme;
    mode: ParticleMode;
    skipRainStreaks: boolean;
  }>({
    hue: scene.hue,
    theme: scene.theme,
    mode: scene.particleMode,
    skipRainStreaks: (isRainGlassScene && rainGlassActive) || (isObsidianHaloScene && haloActive),
  });

  useEffect(() => {
    sceneStateRef.current = {
      hue: scene.hue,
      theme: scene.theme,
      mode: scene.particleMode,
      skipRainStreaks: (isRainGlassScene && rainGlassActive) || (isObsidianHaloScene && haloActive),
    };
  }, [haloActive, isObsidianHaloScene, isRainGlassScene, rainGlassActive, scene]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isMobile = window.innerWidth < 768;
    const particleCount = reducedMotion ? 16 : isMobile ? 38 : 68;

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

    const particles: Particle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.28,
      vy: -0.14 - Math.random() * 0.28,
      r: 0.9 + Math.random() * 2.2,
      len: 10 + Math.random() * 14,
      alpha: 0.16 + Math.random() * 0.34,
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

    let currentHue = sceneStateRef.current.hue;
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
      const { hue, theme, mode, skipRainStreaks } = sceneStateRef.current;

      let hueDiff = hue - currentHue;
      if (hueDiff > 180) hueDiff -= 360;
      if (hueDiff < -180) hueDiff += 360;
      currentHue = (currentHue + hueDiff * Math.min(1, dt * 2.4) + 360) % 360;

      smoothX += (mouseX - smoothX) * 0.04;
      smoothY += (mouseY - smoothY) * 0.04;
      const rawEnergy = engine.getEnergy();
      smoothEnergy += (rawEnergy - smoothEnergy) * 0.12;

      ctx.clearRect(0, 0, width, height);

      if (skipRainStreaks) {
        rafId = requestAnimationFrame(draw);
        return;
      }

      const glowX = width * (0.38 + smoothX * 0.24);
      const glowY = height * (0.2 + smoothY * 0.16);
      const glowRadius = Math.max(width, height) * (0.48 + smoothEnergy * 0.12);
      const glowGrad = ctx.createRadialGradient(glowX, glowY, 0, glowX, glowY, glowRadius);

      if (theme === 'light') {
        glowGrad.addColorStop(
          0,
          `hsla(${currentHue}, 45%, 99%, ${(0.34 + smoothEnergy * 0.14).toFixed(3)})`,
        );
        glowGrad.addColorStop(0.55, `hsla(${currentHue}, 40%, 92%, 0.12)`);
        glowGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      } else {
        glowGrad.addColorStop(
          0,
          `hsla(${currentHue}, 62%, 56%, ${(0.12 + smoothEnergy * 0.1).toFixed(3)})`,
        );
        glowGrad.addColorStop(0.5, `hsla(${currentHue}, 52%, 38%, 0.05)`);
        glowGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      for (const p of particles) {
        if (!reducedMotion) {
          const boost = 1 + smoothEnergy * 1.4;
          if (mode === 'rain') {
            p.x -= 0.75 * boost;
            p.y += (5.2 + p.r * 1.5) * boost;
            if (p.y > height + 24) {
              p.y = -24;
              p.x = Math.random() * width;
            }
            if (p.x < -20) p.x = width + 20;
          } else if (mode === 'breeze') {
            p.x += (0.42 + Math.sin(t * 0.5 + p.phase) * 0.16) * boost;
            p.y += (-0.18 + Math.cos(t * 0.4 + p.phase) * 0.1) * boost;
          } else {
            p.x += (p.vx + Math.sin(t * 0.6 + p.phase) * 0.12) * boost;
            p.y += p.vy * boost;
          }

          if (mode !== 'rain') {
            if (p.y < -16) p.y = height + 16;
            if (p.y > height + 16) p.y = -16;
            if (p.x < -16) p.x = width + 16;
            if (p.x > width + 16) p.x = -16;
          }
        }

        const twinkle = 0.68 + Math.sin(t * 1.35 + p.phase) * 0.32;
        const a = Math.min(0.72, p.alpha * twinkle + smoothEnergy * 0.16);

        if (mode === 'rain') {
          ctx.strokeStyle = `hsla(${currentHue}, 64%, 84%, ${(a * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 2.4, p.y - p.len);
          ctx.stroke();
        } else if (mode === 'breeze') {
          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.95).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1.25 + smoothEnergy * 0.3), 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'warm') {
          ctx.fillStyle = `hsla(38, 86%, 86%, ${(a * 0.85).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1.2 + smoothEnergy * 0.35), 0, Math.PI * 2);
          ctx.fill();
        } else if (mode === 'motes') {
          ctx.fillStyle = `rgba(255, 255, 255, ${(a * 0.9).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (1.1 + smoothEnergy * 0.35), 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = `hsla(${currentHue}, 70%, 82%, ${a.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * (0.9 + smoothEnergy * 0.3), 0, Math.PI * 2);
          ctx.fill();
        }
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
    <div className="backdrop-root" aria-hidden="true">
      {scenes.map((s) => (
        <img
          key={s.id}
          src={resolveSceneUrl(s.image)}
          alt=""
          className={`backdrop-photo ${s.id === scene.id ? 'is-active' : ''}`}
          loading={s.id === scene.id || s.id === 'mist-lake' ? 'eager' : 'lazy'}
        />
      ))}

      <RainGlassLayer
        active={isRainGlassScene}
        imageSrc={resolveSceneUrl(scene.rainGlassImage || scene.image)}
        fallbackImageSrc={resolveSceneUrl(scene.image)}
        onActiveChange={setRainGlassActive}
      />

      <ObsidianHaloLayer active={isObsidianHaloScene} onActiveChange={setHaloActive} />

      <div className="backdrop-scrim" style={{ background: scene.scrim }} />
      <canvas ref={canvasRef} className="backdrop-canvas" />
    </div>
  );
}
