import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_SCENE_ID, SCENE_MAP, SCENES, type SceneDef, type SceneId } from './scenes';

const SCENE_STORAGE_KEY = 'exhale.scene.v1';

function readSavedSceneId(): SceneId {
  try {
    const param = new URLSearchParams(window.location.search).get('scene');
    if (param && param in SCENE_MAP) {
      return param as SceneId;
    }
    const raw = localStorage.getItem(SCENE_STORAGE_KEY);
    if (raw && raw in SCENE_MAP) {
      return raw as SceneId;
    }
  } catch {
    // ignore storage access errors
  }
  return DEFAULT_SCENE_ID;
}

interface SceneContextValue {
  scene: SceneDef;
  scenes: SceneDef[];
  setSceneId: (id: SceneId) => void;
  pickerOpen: boolean;
  setPickerOpen: (open: boolean) => void;
  togglePicker: () => void;
}

const SceneContext = createContext<SceneContextValue | null>(null);

export function SceneProvider({ children }: { children: ReactNode }) {
  const [sceneId, setSceneId] = useState<SceneId>(readSavedSceneId);
  const [pickerOpen, setPickerOpen] = useState(false);

  const scene = useMemo(() => SCENE_MAP[sceneId] || SCENE_MAP[DEFAULT_SCENE_ID], [sceneId]);

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = scene.theme;
    root.dataset.scene = scene.id;
    root.style.setProperty('--accent-h', String(scene.hue));

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', scene.fallbackBg);
    }

    try {
      localStorage.setItem(SCENE_STORAGE_KEY, scene.id);
    } catch {
      // ignore storage access errors
    }
  }, [scene]);

  const togglePicker = () => setPickerOpen((o) => !o);

  return (
    <SceneContext.Provider
      value={{
        scene,
        scenes: SCENES,
        setSceneId,
        pickerOpen,
        setPickerOpen,
        togglePicker,
      }}
    >
      {children}
    </SceneContext.Provider>
  );
}

export function useScene(): SceneContextValue {
  const ctx = useContext(SceneContext);
  if (!ctx) {
    throw new Error('useScene must be used within SceneProvider');
  }
  return ctx;
}
