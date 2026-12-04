import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PlayerProvider, usePlayer } from './audio/PlayerContext';
import { Backdrop } from './components/Backdrop';
import { Cursor } from './components/Cursor';
import { Footer } from './components/Footer';
import { GamesHub } from './components/games/GamesHub';
import { Hero } from './components/Hero';
import { IntroGate } from './components/IntroGate';
import { Nav } from './components/Nav';
import { PlayerDock } from './components/player/PlayerDock';
import { Playlist } from './components/player/Playlist';
import { Wall } from './components/wall/Wall';
import { MoodProvider, useMood } from './lib/MoodContext';
import { getHuggedSet, notesStore, type NewNote, type Note } from './lib/notes';

function ExhaleShell() {
  const { mood } = useMood();
  const { enterWithAudio, enterMuted } = usePlayer();

  const [notes, setNotes] = useState<Note[]>([]);
  const [huggedIds, setHuggedIds] = useState<Set<string>>(() => getHuggedSet());
  const [toast, setToast] = useState<string | null>(null);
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

  const handleAddNote = useCallback(
    async (newNote: NewNote) => {
      const created = await notesStore.add(newNote);
      setNotes((prev) => [created, ...prev]);
      showToast('已安全放进树洞。');
    },
    [showToast],
  );

  const handleHugNote = useCallback(async (id: string) => {
    if (huggedIds.has(id)) return;
    setHuggedIds((prev) => {
      const next = new Set(prev);
      next.add(id);
      return next;
    });
    setNotes((prev) => prev.map((n) => (n.id === id ? { ...n, hugs: n.hugs + 1 } : n)));
    await notesStore.hug(id);
  }, [huggedIds]);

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
        await enterWithAudio(mood.trackId);
      } else {
        enterMuted();
      }
    },
    [enterMuted, enterWithAudio, mood.trackId],
  );

  return (
    <>
      <Backdrop />
      <Cursor />
      <IntroGate onEnter={handleGateEnter} />

      <div style={{ position: 'relative', zIndex: 2 }}>
        <Nav />
        <main>
          <Hero notesCount={notes.length} totalHugs={totalHugs} />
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
        <Footer />
      </div>

      <PlayerDock />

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
    <MoodProvider>
      <PlayerProvider>
        <ExhaleShell />
      </PlayerProvider>
    </MoodProvider>
  );
}
