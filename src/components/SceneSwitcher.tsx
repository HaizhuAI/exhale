import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useScene } from '../lib/SceneContext';
import { resolveSceneUrl } from '../lib/scenes';
import './SceneSwitcher.css';

export function SceneSwitcher() {
  const { scene, scenes, setSceneId, pickerOpen, setPickerOpen, togglePicker } = useScene();
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!pickerOpen) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-scene-trigger="true"]')) return;
      if (rootRef.current && !rootRef.current.contains(target)) {
        setPickerOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPickerOpen(false);
      }
    };

    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [pickerOpen, setPickerOpen]);

  return (
    <div ref={rootRef} className="scene-switcher-root">
      <button
        type="button"
        className={`nav-scene-pill ${pickerOpen ? 'is-open' : ''}`}
        onClick={togglePicker}
        aria-label="切换沉浸场景"
        aria-expanded={pickerOpen}
        data-scene-trigger="true"
        data-cursor="hover"
      >
        <img
          src={resolveSceneUrl(scene.image)}
          alt=""
          className="scene-btn-thumb"
          aria-hidden="true"
        />
        <span className="scene-btn-label">{scene.name}</span>
        <ChevronDown
          size={12}
          strokeWidth={1.7}
          className={`scene-btn-caret ${pickerOpen ? 'is-open' : ''}`}
        />
      </button>

      <AnimatePresence>
        {pickerOpen && (
          <motion.div
            className="scene-popover glass"
            role="dialog"
            aria-label="选择固定沉浸场景"
            initial={{ opacity: 0, y: -6, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.96 }}
            transition={{ duration: 0.18 }}
          >
            <div className="scene-popover-head">
              <span className="scene-popover-title">沉浸场景 · SCENES</span>
              <span className="scene-popover-sub">固定切换 · 自动记住</span>
            </div>

            <div className="scene-options">
              {scenes.map((s) => {
                const active = s.id === scene.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={`scene-option ${active ? 'is-active' : ''}`}
                    onClick={() => {
                      setSceneId(s.id);
                      setPickerOpen(false);
                    }}
                    data-cursor="hover"
                  >
                    <img
                      src={resolveSceneUrl(s.image)}
                      alt={s.name}
                      className="scene-option-img"
                    />
                    <div className="scene-option-meta">
                      <div className="scene-option-top">
                        <span className="scene-option-name">{s.name}</span>
                        <span className="scene-option-tag">{s.tag}</span>
                      </div>
                      <div className="scene-option-desc">
                        {s.en} · {s.desc}
                      </div>
                    </div>
                    {active && (
                      <span className="scene-option-check" aria-hidden="true">
                        <Check size={14} strokeWidth={2} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
