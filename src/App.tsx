import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlayerProvider, usePlayer } from './audio/PlayerContext';
import { AdminModal } from './components/admin/AdminModal';
import { Backdrop } from './components/Backdrop';
import { Cursor } from './components/Cursor';
import { Footer } from './components/Footer';
import { GamesHub } from './components/games/GamesHub';
import { Hero } from './components/Hero';
import { IntroGate } from './components/IntroGate';
import { Nav } from './components/Nav';
import { FloatingPlayer } from './components/player/FloatingPlayer';
import { Playlist } from './components/player/Playlist';
import { Wall } from './components/wall/Wall';
import { generateAnonName } from './lib/anon';
import { getHuggedSet, notesStore, type NewNote, type Note } from './lib/notes';
import { SceneProvider } from './lib/SceneContext';

function ExhaleShell() {
  const { enterWithAudio, enterMuted, setControllerOpen } = usePlayer();

  const [notes, setNotes] = useState<Note[]>([]);
  const [huggedIds, setHuggedIds] = useState<Set<string>>(() => getHuggedSet());
  const [toast, setToast] = useState<string | null>(null);
  const [adminOpen, setAdminOpen] = useState(() => {
    if (typeof window === 'undefined') return false;
    const params = new URLSearchParams(window.location.search);
    return params.get('admin') === '1' || window.location.hash === '#admin';
  });
  const toastTimerRef = useRef<number>(0);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    let mounted = true;
    notesStore
      .list()
      .then((rows) => {
        if (mounted) setNotes(rows);
      })
      .catch(() => {
        // fallback ignored
      });
    return () => {
      mounted = false;
      window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleAddNote = useCallback(
    async (newNote: NewNote) => {
      const created = await notesStore.add(newNote);
      setNotes((prev) => [created, ...prev]);
      showToast('已安全放进树洞。');
    },
    [showToast],
  );

  const handleQuickPost = useCallback(
    async (text: string) => {
      await handleAddNote({
        text,
        mood: 'calm',
        tint: 'mist',
        author: generateAnonName(),
      });
    },
    [handleAddNote],
  );

  const handleHugNote = useCallback(
    async (id: string) => {
      if (huggedIds.has(id)) return;
      setHuggedIds((prev) => {
        const next = new Set(prev);
        next.add(id);
        return next;
      });
      setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, hugs: n.hugs + 1 } : n)));
      await notesStore.hug(id);
    },
    [huggedIds],
  );

  const handleBurnNote = useCallback(
    async (id: string) => {
      await notesStore.remove(id);
      setNotes((prev) => prev.filter((n) => n.id !== id));
      showToast('它已化作灰烬。');
    },
    [showToast],
  );

  const totalHugs = useMemo(
    () => notes.reduce((sum, n) => sum + (n.hugs || 0), 0),
    [notes],
  );

  const handleGateEnter = useCallback(
    async (withAudio: boolean) => {
      if (withAudio) {
        await enterWithAudio();
      } else {
        enterMuted();
      }
    },
    [enterMuted, enterWithAudio],
  );

  return (
    <>
      <Backdrop />
      <Cursor />
      <IntroGate onEnter={handleGateEnter} />

      <div style={{ position: 'relative', zIndex: 2 }}>
        <Nav />
        <main>
          <Hero
            notes={notes}
            totalHugs={totalHugs}
            onQuickPost={handleQuickPost}
            onOpenMusic={() => setControllerOpen(true)}
          />
          <Wall
            notes={notes}
            huggedIds={huggedIds}
            onAddNote={handleAddNote}
            onHugNote={handleHugNote}
            onBurnNote={handleBurnNote}
          />
          <GamesHub />
          <Playlist />
        </main>
        <Footer onOpenAdmin={() => setAdminOpen(true)} />
      </div>

      <FloatingPlayer />
      <AdminModal open={adminOpen} onClose={() => setAdminOpen(false)} />

      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          {toast}
        </div>
      )}

      <div className="film-grain" aria-hidden="true" />
    </>
  );
}

export default function App() {
  return (
    <SceneProvider>
      <PlayerProvider>
        <ExhaleShell />
      </PlayerProvider>
    </SceneProvider>
  );
}
