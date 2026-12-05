import { ArrowRight, Flame, Heart, X } from 'lucide-react';
import { useEffect } from 'react';
import { engine } from '../../audio/engine';
import { formatRelativeTime } from '../../lib/filter';
import { MOOD_MAP } from '../../lib/moods';
import type { Note } from '../../lib/notes';
import { Annot } from '../Annot';

interface NoteModalProps {
  note: Note | null;
  hugged: boolean;
  isRandomDraw: boolean;
  onClose: () => void;
  onHug: (id: string) => void;
  onBurn: (id: string) => void;
  onDrawAnother: () => void;
}

export function NoteModal({
  note,
  hugged,
  isRandomDraw,
  onClose,
  onHug,
  onBurn,
  onDrawAnother,
}: NoteModalProps) {
  useEffect(() => {
    if (!note) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [note, onClose]);

  if (!note) return null;

  const mood = MOOD_MAP[note.mood] || MOOD_MAP.calm;

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="便利贴详情"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Annot className="modal-panel glass" label={`NOTE // ${mood.en.toUpperCase()}`} always>
        <div className="modal-header">
          <span className="note-mood-tag" style={{ '--note-h': mood.hue } as React.CSSProperties}>
            <span className="note-mood-dot" />
            {mood.label} · {mood.en}
          </span>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="关闭弹窗"
            data-cursor="hover"
          >
            <X size={15} strokeWidth={1.6} />
          </button>
        </div>

        <p className="note-text" style={{ fontSize: 19, lineHeight: 1.85 }}>
          {note.text}
        </p>

        <div className="note-meta" style={{ marginBottom: 20 }}>
          <span>{note.author}</span>
          <span>{formatRelativeTime(note.createdAt)}</span>
        </div>

        <div className="note-actions" style={{ flexWrap: 'wrap' }}>
          <div className="note-btn-group">
            <button
              type="button"
              className={`btn-pill ${hugged ? 'is-active' : ''}`}
              onClick={() => {
                if (!hugged) {
                  engine.sfx.heart();
                  onHug(note.id);
                }
              }}
              disabled={hugged}
              data-cursor="hover"
            >
              <Heart
                size={13.5}
                strokeWidth={1.6}
                fill={hugged ? '#e58da0' : 'none'}
                color={hugged ? '#e58da0' : 'currentColor'}
              />
              <span>抱抱 {note.hugs}</span>
            </button>

            <button
              type="button"
              className="btn-pill"
              onClick={() => {
                engine.sfx.whoosh();
                onBurn(note.id);
                onClose();
              }}
              data-cursor="hover"
            >
              <Flame size={13.5} strokeWidth={1.6} />
              <span>燃烧</span>
            </button>
          </div>

          {isRandomDraw && (
            <button
              type="button"
              className="btn-pill is-primary"
              onClick={onDrawAnother}
              data-cursor="hover"
            >
              <span>再抽一张</span>
              <ArrowRight size={13.5} strokeWidth={1.6} />
            </button>
          )}
        </div>
      </Annot>
    </div>
  );
}
