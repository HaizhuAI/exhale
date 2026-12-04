import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { MOOD_MAP, MOODS, type MoodDef, type MoodId } from './moods';

const STORAGE_KEY = 'exhale.mood.v1';

interface MoodContextValue {
  moodId: MoodId;
  mood: MoodDef;
  setMoodId: (id: MoodId) => void;
}

const MoodContext = createContext<MoodContextValue | null>(null);

function readInitialMood(): MoodId {
  try {
    const saved = localStorage.getItem(STORAGE_KEY) as MoodId | null;
    if (saved && saved in MOOD_MAP) {
      return saved;
    }
  } catch {
    // ignore storage failures
  }
  return MOODS[0].id;
}

export function MoodProvider({ children }: { children: ReactNode }) {
  const [moodId, setMoodIdState] = useState<MoodId>(readInitialMood);
  const mood = MOOD_MAP[moodId];

  useEffect(() => {
    document.documentElement.style.setProperty('--accent-h', String(mood.hue));
    try {
      localStorage.setItem(STORAGE_KEY, mood.id);
    } catch {
      // ignore storage failures
    }
  }, [mood]);

  const setMoodId = (id: MoodId) => {
    if (id in MOOD_MAP) {
      setMoodIdState(id);
    }
  };

  return (
    <MoodContext.Provider value={{ moodId, mood, setMoodId }}>
      {children}
    </MoodContext.Provider>
  );
}

export function useMood(): MoodContextValue {
  const ctx = useContext(MoodContext);
  if (!ctx) {
    throw new Error('useMood must be used within MoodProvider');
  }
  return ctx;
}
