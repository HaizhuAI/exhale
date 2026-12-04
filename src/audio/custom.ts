export interface UploadedTrackRecord {
  id: string;
  name: string;
  size: number;
  type: string;
  createdAt: number;
  blob: Blob;
}

export interface UrlTrackRecord {
  id: string;
  name: string;
  url: string;
  createdAt: number;
}

const DB_NAME = 'exhale';
const DB_VERSION = 1;
const STORE_NAME = 'tracks';
const URL_TRACKS_KEY = 'exhale.urlTracks.v1';

function openTracksDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listUploadedTracks(): Promise<UploadedTrackRecord[]> {
  try {
    const db = await openTracksDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const list = (req.result as UploadedTrackRecord[]) || [];
        list.sort((a, b) => b.createdAt - a.createdAt);
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveUploadedTrack(file: File): Promise<UploadedTrackRecord> {
  const record: UploadedTrackRecord = {
    id: `blob-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: file.name.replace(/\.[^/.]+$/, '') || file.name,
    size: file.size,
    type: file.type || 'audio/mpeg',
    createdAt: Date.now(),
    blob: file,
  };
  const db = await openTracksDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return record;
}

export async function deleteUploadedTrack(id: string): Promise<void> {
  try {
    const db = await openTracksDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function listUrlTracks(): UrlTrackRecord[] {
  try {
    const raw = localStorage.getItem(URL_TRACKS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function addUrlTrack(url: string, customName?: string): UrlTrackRecord {
  const cleanUrl = url.trim();
  let derivedName = customName?.trim();
  if (!derivedName) {
    try {
      const u = new URL(cleanUrl);
      const tail = u.pathname.split('/').filter(Boolean).pop() || u.hostname;
      derivedName = decodeURIComponent(tail).replace(/\.[^/.]+$/, '');
    } catch {
      derivedName = '外部音频';
    }
  }
  const record: UrlTrackRecord = {
    id: `url-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: derivedName || '外部音频',
    url: cleanUrl,
    createdAt: Date.now(),
  };
  const next = [record, ...listUrlTracks()];
  try {
    localStorage.setItem(URL_TRACKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return record;
}

export function deleteUrlTrack(id: string): void {
  const next = listUrlTracks().filter((t) => t.id !== id);
  try {
    localStorage.setItem(URL_TRACKS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}
