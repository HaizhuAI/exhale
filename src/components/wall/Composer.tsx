import { RefreshCw, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { generateAnonName } from '../../lib/anon';
import {
  getPostCooldownRemaining,
  markPostTimestamp,
  MAX_NOTE_LENGTH,
  MIN_NOTE_LENGTH,
  sanitizeNoteText,
} from '../../lib/filter';
import { MOODS, type MoodId } from '../../lib/moods';
import { TINT_SWATCHES, type NewNote } from '../../lib/notes';
import { Annot } from '../Annot';

interface ComposerProps {
  open: boolean;
  defaultMood: MoodId;
  onClose: () => void;
  onSubmit: (note: NewNote) => Promise<void>;
}

export function Composer({ open, defaultMood, onClose, onSubmit }: ComposerProps) {
  const [text, setText] = useState('');
  const [mood, setMood] = useState<MoodId>(defaultMood);
  const [tint, setTint] = useState<string>(TINT_SWATCHES[0].id);
  const [author, setAuthor] = useState(() => generateAnonName());
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMood(defaultMood);
    setError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, defaultMood, onClose]);

  if (!open) return null;

  const handleSubmit = async () => {
    const cleaned = sanitizeNoteText(text);
    if (cleaned.length < MIN_NOTE_LENGTH) {
      setError(`至少写下 ${MIN_NOTE_LENGTH} 个字，哪怕只是此刻的一声叹息。`);
      return;
    }
    const cooldown = getPostCooldownRemaining();
    if (cooldown > 0) {
      setError(`请稍微歇一会再发布（剩余 ${cooldown} 秒）。`);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ text: cleaned, mood, tint, author });
      markPostTimestamp();
      setText('');
      setAuthor(generateAnonName());
      onClose();
    } catch {
      setError('投递没有成功，请稍后再试。');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="写下此刻的情绪便签"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Annot className="modal-panel glass" label="COMPOSE // NEW_NOTE" always>
        <div className="modal-header">
          <h3 className="modal-title">写下此刻</h3>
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

        <textarea
          className="composer-textarea"
          value={text}
          maxLength={MAX_NOTE_LENGTH}
          onChange={(e) => setText(e.target.value)}
          placeholder="这里没有人认识你。说吧。"
          autoFocus
        />
        <div className="composer-count">
          {text.length} / {MAX_NOTE_LENGTH}
        </div>

        <div className="composer-row">
          <span className="composer-label">此刻情绪</span>
          <div className="wall-filters">
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn-pill ${mood === m.id ? 'is-active' : ''}`}
                onClick={() => setMood(m.id)}
                data-cursor="hover"
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="composer-row">
          <span className="composer-label">纸张底色</span>
          <div className="swatch-row">
            {TINT_SWATCHES.map((s) => (
              <button
                key={s.id}
                type="button"
                className={`swatch-btn ${tint === s.id ? 'is-active' : ''}`}
                style={{ backgroundColor: s.color }}
                onClick={() => setTint(s.id)}
                title={s.label}
                aria-label={`纸张底色：${s.label}`}
                data-cursor="hover"
              />
            ))}
          </div>
        </div>

        <div className="composer-row">
          <span className="composer-label">匿名署名</span>
          <div className="anon-row">
            <span>{author}</span>
            <button
              type="button"
              className="btn-pill"
              onClick={() => setAuthor(generateAnonName())}
              data-cursor="hover"
            >
              <RefreshCw size={12} strokeWidth={1.6} />
              <span>换一个</span>
            </button>
          </div>
        </div>

        {error && <div className="composer-error">{error}</div>}

        <div className="composer-footer">
          <button type="button" className="btn-pill" onClick={onClose} data-cursor="hover">
            取消
          </button>
          <button
            type="button"
            className="btn-pill is-primary"
            onClick={() => void handleSubmit()}
            disabled={submitting}
            data-cursor="hover"
          >
            {submitting ? '正在投递…' : '放进树洞'}
          </button>
        </div>

        <p className="composer-helpline">
          如果你此刻正经历难以承受的痛苦：全国统一心理援助热线 <strong>12356</strong> ·
          希望24热线 <strong>400-161-9995</strong> 随时在线。
        </p>
      </Annot>
    </div>
  );
}
