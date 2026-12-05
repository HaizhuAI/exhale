import { Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useScene } from '../../lib/SceneContext';

interface EmbeddedGameFrameProps {
  file: string;
  title: string;
  hint: string;
  expanded: boolean;
  onToggleExpand: () => void;
}

export function EmbeddedGameFrame({
  file,
  title,
  hint,
  expanded,
  onToggleExpand,
}: EmbeddedGameFrameProps) {
  const { scene } = useScene();
  const [reloadKey, setReloadKey] = useState(0);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  const src = `${normalizedBase}games/${file}?theme=${scene.theme}&hue=${scene.hue}`;

  const pushTheme = useCallback(() => {
    try {
      iframeRef.current?.contentWindow?.postMessage(
        { type: 'exhale-theme', theme: scene.theme, hue: scene.hue },
        '*',
      );
    } catch {
      // ignore cross-frame delivery issues
    }
  }, [scene.hue, scene.theme]);

  useEffect(() => {
    pushTheme();
  }, [pushTheme]);

  return (
    <div>
      <div className="game-stage-bar">
        <div>
          <span className="mono-label" style={{ display: 'block', color: 'var(--accent)' }}>
            HTML5 独立源码 // games/{file}
          </span>
          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{hint}</span>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          <button
            type="button"
            className="btn-pill"
            onClick={onToggleExpand}
            data-cursor="hover"
          >
            {expanded ? <Minimize2 size={13} strokeWidth={1.6} /> : <Maximize2 size={13} strokeWidth={1.6} />}
            <span>{expanded ? '标准尺寸' : '宽屏模式'}</span>
          </button>
          <button
            type="button"
            className="btn-pill"
            onClick={() => setReloadKey((k) => k + 1)}
            data-cursor="hover"
          >
            <RotateCcw size={13} strokeWidth={1.6} />
            <span>重载源码</span>
          </button>
        </div>
      </div>

      <iframe
        ref={iframeRef}
        key={reloadKey}
        src={src}
        title={title}
        className={`embedded-game-iframe ${expanded ? 'is-expanded' : ''}`}
        sandbox="allow-scripts allow-same-origin"
        onLoad={pushTheme}
      />
    </div>
  );
}
