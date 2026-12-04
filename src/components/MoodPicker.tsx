import { useState, type CSSProperties, type PointerEvent } from 'react';
import { MOODS, type MoodDef } from '../lib/moods';
import { useMood } from '../lib/MoodContext';
import { Annot } from './Annot';

interface OrbButtonProps {
  item: MoodDef;
  index: number;
  active: boolean;
  onSelect: () => void;
}

function MoodOrbButton({ item, index, active, onSelect }: OrbButtonProps) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const reduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const handleMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (reduced) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = ((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2)) * 8;
    const dy = ((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2)) * 8;
    setOffset({
      x: Math.max(-8, Math.min(8, dx)),
      y: Math.max(-8, Math.min(8, dy)),
    });
  };

  const handleLeave = () => {
    setOffset({ x: 0, y: 0 });
  };

  return (
    <Annot label={`HUE ${item.hue}°`} showSize={false}>
      <button
        type="button"
        className={`mood-orb-btn ${active ? 'is-active' : ''}`}
        style={{ '--orb-h': item.hue } as CSSProperties}
        onClick={onSelect}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        data-cursor="hover"
        aria-pressed={active}
      >
        <div
          className="mood-orb-sphere"
          style={{
            transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
            animationDelay: `${index * 0.45}s`,
          }}
          aria-hidden="true"
        />
        <span className="mood-orb-label">{item.label}</span>
        <span className="mood-orb-en">{item.en}</span>
      </button>
    </Annot>
  );
}

export function MoodPicker() {
  const { moodId, setMoodId } = useMood();

  return (
    <div className="mood-picker-wrap">
      <div className="mood-orbs-grid" role="group" aria-label="选择你此刻的心情颜色">
        {MOODS.map((item, idx) => (
          <MoodOrbButton
            key={item.id}
            item={item}
            index={idx}
            active={moodId === item.id}
            onSelect={() => setMoodId(item.id)}
          />
        ))}
      </div>
    </div>
  );
}
