import { useEffect, useRef, useState } from 'react';
import { engine } from '../../audio/engine';

const BUBBLES_COUNT_KEY = 'exhale.bubblesPopped.v1';

function getGridCount(): number {
  if (typeof window !== 'undefined' && window.innerWidth <= 640) {
    return 48; // 6 x 8
  }
  return 96; // 12 x 8
}

function readTotalPopped(): number {
  try {
    const raw = Number(localStorage.getItem(BUBBLES_COUNT_KEY));
    return Number.isFinite(raw) && raw > 0 ? raw : 0;
  } catch {
    return 0;
  }
}

export function BubbleWrap() {
  const [count, setCount] = useState(getGridCount);
  const [popped, setPopped] = useState<boolean[]>(() => Array(getGridCount()).fill(false));
  const [totalPopped, setTotalPopped] = useState(readTotalPopped);
  const draggingRef = useRef(false);

  useEffect(() => {
    const onResize = () => {
      const nextCount = getGridCount();
      if (nextCount !== count) {
        setCount(nextCount);
        setPopped(Array(nextCount).fill(false));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [count]);

  useEffect(() => {
    const up = () => {
      draggingRef.current = false;
    };
    window.addEventListener('pointerup', up);
    return () => window.removeEventListener('pointerup', up);
  }, []);

  const popAt = (idx: number) => {
    setPopped((prev) => {
      if (prev[idx]) return prev;
      const next = [...prev];
      next[idx] = true;
      engine.sfx.pop(900 + ((idx * 137) % 900));

      setTotalPopped((t) => {
        const updated = t + 1;
        try {
          localStorage.setItem(BUBBLES_COUNT_KEY, String(updated));
        } catch {
          // ignore
        }
        return updated;
      });

      if (next.every(Boolean)) {
        window.setTimeout(() => {
          engine.sfx.whoosh();
          setPopped(Array(next.length).fill(false));
        }, 420);
      }
      return next;
    });
  };

  return (
    <div>
      <div className="game-stage-bar">
        <span className="mono-label">
          已捏爆 <strong style={{ color: 'var(--accent)' }}>{totalPopped}</strong> 个 · 支持按住连续滑动捏爆
        </span>
        <button
          type="button"
          className="btn-pill"
          onClick={() => {
            engine.sfx.whoosh();
            setPopped(Array(count).fill(false));
          }}
          data-cursor="hover"
        >
          换一张新泡泡纸
        </button>
      </div>

      <div className="bubble-sheet">
        {popped.map((isPopped, idx) => (
          <button
            key={idx}
            type="button"
            className={`bubble-cell ${isPopped ? 'is-popped' : ''}`}
            onPointerDown={(e) => {
              e.preventDefault();
              draggingRef.current = true;
              popAt(idx);
            }}
            onPointerEnter={() => {
              if (draggingRef.current) popAt(idx);
            }}
            aria-label={`泡泡 ${idx + 1}${isPopped ? ' 已捏爆' : ''}`}
          />
        ))}
      </div>
    </div>
  );
}
