import { buildSeedNotes, type NewNote, type Note, type NotesAdapter } from './seed';

export type { NewNote, Note, NotesAdapter } from './seed';
export { TINT_SWATCHES } from './seed';

const NOTES_KEY = 'exhale.notes.v1';
const HUGGED_KEY = 'exhale.hugged.v1';
const BURNED_KEY = 'exhale.burned.v1';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export function isSupabaseEnabled(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

function readIdSet(key: string): Set<string> {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function writeIdSet(key: string, set: Set<string>): void {
  try {
    localStorage.setItem(key, JSON.stringify(Array.from(set)));
  } catch {
    // ignore storage errors
  }
}

export function getHuggedSet(): Set<string> {
  return readIdSet(HUGGED_KEY);
}

export function markHugged(id: string): void {
  const set = readIdSet(HUGGED_KEY);
  set.add(id);
  writeIdSet(HUGGED_KEY, set);
}

export function getBurnedSet(): Set<string> {
  return readIdSet(BURNED_KEY);
}

export function markBurned(id: string): void {
  const set = readIdSet(BURNED_KEY);
  set.add(id);
  writeIdSet(BURNED_KEY, set);
}

function readLocalNotes(): Note[] {
  try {
    const raw = localStorage.getItem(NOTES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Note[];
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch {
    // fall back to seed
  }
  const seeded = buildSeedNotes();
  writeLocalNotes(seeded);
  return seeded;
}

function writeLocalNotes(notes: Note[]): void {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes));
  } catch {
    // ignore storage errors
  }
}

class LocalNotesAdapter implements NotesAdapter {
  async list(): Promise<Note[]> {
    const burned = getBurnedSet();
    return readLocalNotes()
      .filter((n) => !burned.has(n.id))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  async add(newNote: NewNote): Promise<Note> {
    const note: Note = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      text: newNote.text,
      mood: newNote.mood,
      tint: newNote.tint,
      author: newNote.author,
      createdAt: Date.now(),
      hugs: 0,
      mine: true,
    };
    const existing = readLocalNotes();
    writeLocalNotes([note, ...existing]);
    return note;
  }

  async hug(id: string): Promise<void> {
    const hugged = getHuggedSet();
    if (hugged.has(id)) return;
    markHugged(id);
    const notes = readLocalNotes().map((n) =>
      n.id === id ? { ...n, hugs: n.hugs + 1 } : n,
    );
    writeLocalNotes(notes);
  }

  async remove(id: string): Promise<void> {
    const notes = readLocalNotes();
    const target = notes.find((n) => n.id === id);
    if (target?.mine) {
      writeLocalNotes(notes.filter((n) => n.id !== id));
    } else {
      markBurned(id);
    }
  }
}

interface SupabaseRow {
  id: string;
  text: string;
  mood: Note['mood'];
  tint: string;
  author: string;
  created_at: string;
  hugs: number;
}

const MINE_IDS_KEY = 'exhale.mineIds.v1';

class SupabaseNotesAdapter implements NotesAdapter {
  private baseUrl: string;
  private apiKey: string;

  constructor(baseUrl: string, apiKey: string) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiKey = apiKey;
  }

  private headers(): HeadersInit {
    return {
      apikey: this.apiKey,
      Authorization: `Bearer ${this.apiKey}`,
      'Content-Type': 'application/json',
    };
  }

  async list(): Promise<Note[]> {
    const burned = getBurnedSet();
    const mineIds = readIdSet(MINE_IDS_KEY);
    const res = await fetch(
      `${this.baseUrl}/rest/v1/notes?select=*&order=created_at.desc&limit=120`,
      { headers: this.headers() },
    );
    if (!res.ok) {
      throw new Error(`Supabase list failed: ${res.status}`);
    }
    const rows = (await res.json()) as SupabaseRow[];
    return rows
      .filter((r) => !burned.has(r.id))
      .map((r) => ({
        id: r.id,
        text: r.text,
        mood: r.mood,
        tint: r.tint || 'mist',
        author: r.author,
        createdAt: new Date(r.created_at).getTime(),
        hugs: r.hugs ?? 0,
        mine: mineIds.has(r.id),
      }));
  }

  async add(newNote: NewNote): Promise<Note> {
    const res = await fetch(`${this.baseUrl}/rest/v1/notes`, {
      method: 'POST',
      headers: {
        ...this.headers(),
        Prefer: 'return=representation',
      },
      body: JSON.stringify({
        text: newNote.text,
        mood: newNote.mood,
        tint: newNote.tint,
        author: newNote.author,
      }),
    });
    if (!res.ok) {
      throw new Error(`Supabase insert failed: ${res.status}`);
    }
    const rows = (await res.json()) as SupabaseRow[];
    const r = rows[0];
    const mine = readIdSet(MINE_IDS_KEY);
    mine.add(r.id);
    writeIdSet(MINE_IDS_KEY, mine);
    return {
      id: r.id,
      text: r.text,
      mood: r.mood,
      tint: r.tint || 'mist',
      author: r.author,
      createdAt: new Date(r.created_at).getTime(),
      hugs: r.hugs ?? 0,
      mine: true,
    };
  }

  async hug(id: string): Promise<void> {
    const hugged = getHuggedSet();
    if (hugged.has(id)) return;
    markHugged(id);
    await fetch(`${this.baseUrl}/rest/v1/rpc/hug_note`, {
      method: 'POST',
      headers: this.headers(),
      body: JSON.stringify({ note_id: id }),
    });
  }

  async remove(id: string): Promise<void> {
    markBurned(id);
    const mine = readIdSet(MINE_IDS_KEY);
    if (mine.has(id)) {
      await fetch(`${this.baseUrl}/rest/v1/notes?id=eq.${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: this.headers(),
      }).catch(() => {});
    }
  }
}

export const notesStore: NotesAdapter = isSupabaseEnabled()
  ? new SupabaseNotesAdapter(SUPABASE_URL!, SUPABASE_ANON_KEY!)
  : new LocalNotesAdapter();
