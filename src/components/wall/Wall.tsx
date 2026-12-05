import { AnimatePresence } from 'framer-motion';
import { Plus, Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { MOODS, type MoodId } from '../../lib/moods';
import type { NewNote, Note } from '../../lib/notes';
import { Composer } from './Composer';
import { NoteCard } from './NoteCard';
import { NoteModal } from './NoteModal';
import './Wall.css';

interface WallProps {
  notes: Note[];
  huggedIds: Set<string>;
  onAddNote: (note: NewNote) => Promise<void>;
  onHugNote: (id: string) => Promise<void>;
  onBurnNote: (id: string) => Promise<void>;
}

export function Wall({ notes, huggedIds, onAddNote, onHugNote, onBurnNote }: WallProps) {
  const [filterMood, setFilterMood] = useState<'all' | MoodId>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'warmest'>('latest');
  const [search, setSearch] = useState('');
  const [composerOpen, setComposerOpen] = useState(false);
  const [modalNoteId, setModalNoteId] = useState<string | null>(null);
  const [isRandomDraw, setIsRandomDraw] = useState(false);

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = notes.filter((n) => {
      if (filterMood !== 'all' && n.mood !== filterMood) return false;
      if (q && !n.text.toLowerCase().includes(q) && !n.author.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
    return filtered.sort((a, b) => {
      if (sortBy === 'warmest') {
        return b.hugs - a.hugs || b.createdAt - a.createdAt;
      }
      return b.createdAt - a.createdAt;
    });
  }, [notes, filterMood, sortBy, search]);

  const activeModalNote = useMemo(
    () => (modalNoteId ? notes.find((n) => n.id === modalNoteId) || null : null),
    [notes, modalNoteId],
  );

  const handleRandomDraw = () => {
    const pool = visibleNotes.length > 0 ? visibleNotes : notes;
    if (pool.length === 0) return;
    const candidates = pool.filter((n) => n.id !== modalNoteId);
    const list = candidates.length > 0 ? candidates : pool;
    const picked = list[Math.floor(Math.random() * list.length)];
    setIsRandomDraw(true);
    setModalNoteId(picked.id);
  };

  return (
    <section id="wall" className="section">
      <div className="shell">
        <div className="section-header">
          <div>
            <div className="section-index">02 / 匿名便签墙</div>
            <h2 className="section-title">
              树洞墙 <em>/ The Wall</em>
            </h2>
            <p className="section-sub">
              没有身份、没有审视。你可以把心事贴在这里，拥抱陌生人，或亲手将它烧成灰烬。
            </p>
          </div>

          <div className="wall-controls">
            <button
              type="button"
              className="btn-pill"
              onClick={handleRandomDraw}
              data-cursor="hover"
            >
              <Shuffle size={13} strokeWidth={1.6} />
              <span>随机抽一张</span>
            </button>
            <button
              type="button"
              className="btn-pill is-primary"
              onClick={() => setComposerOpen(true)}
              data-cursor="hover"
            >
              <Plus size={14} strokeWidth={1.6} />
              <span>写下此刻</span>
            </button>
          </div>
        </div>

        <div className="wall-toolbar">
          <div className="wall-filters" role="group" aria-label="按心情筛选便签">
            <button
              type="button"
              className={`btn-pill ${filterMood === 'all' ? 'is-active' : ''}`}
              onClick={() => setFilterMood('all')}
              data-cursor="hover"
            >
              全部 ({notes.length})
            </button>
            {MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`btn-pill ${filterMood === m.id ? 'is-active' : ''}`}
                onClick={() => setFilterMood(m.id)}
                data-cursor="hover"
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="wall-controls">
            <input
              type="search"
              className="wall-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="搜索心事…"
              aria-label="搜索树洞便签"
            />
            <button
              type="button"
              className={`btn-pill ${sortBy === 'latest' ? 'is-active' : ''}`}
              onClick={() => setSortBy('latest')}
              data-cursor="hover"
            >
              最新
            </button>
            <button
              type="button"
              className={`btn-pill ${sortBy === 'warmest' ? 'is-active' : ''}`}
              onClick={() => setSortBy('warmest')}
              data-cursor="hover"
            >
              最暖
            </button>
          </div>
        </div>

        {visibleNotes.length === 0 ? (
          <div className="wall-empty">
            没有找到匹配的便签。你可以清空筛选，或者成为第一个写下此刻的人。
          </div>
        ) : (
          <div className="wall-masonry">
            <AnimatePresence mode="popLayout">
              {visibleNotes.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  hugged={huggedIds.has(note.id)}
                  onHug={(id) => void onHugNote(id)}
                  onBurn={(id) => void onBurnNote(id)}
                  onOpen={(n) => {
                    setIsRandomDraw(false);
                    setModalNoteId(n.id);
                  }}
                />
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>

      <Composer
        open={composerOpen}
        defaultMood="calm"
        onClose={() => setComposerOpen(false)}
        onSubmit={onAddNote}
      />

      <NoteModal
        note={activeModalNote}
        hugged={activeModalNote ? huggedIds.has(activeModalNote.id) : false}
        isRandomDraw={isRandomDraw}
        onClose={() => setModalNoteId(null)}
        onHug={(id) => void onHugNote(id)}
        onBurn={(id) => void onBurnNote(id)}
        onDrawAnother={handleRandomDraw}
      />
    </section>
  );
}
