import { GENERATIVE_TRACKS } from './tracks';

export interface ManifestTrack {
  id: string;
  kind: 'generative' | 'audio';
  name: string;
  en: string;
  moodLabel: string;
  hue: number;
  desc: string;
  src?: string;
  cover?: string;
  enabled: boolean;
}

export interface PlaylistManifest {
  version: number;
  updatedAt: string;
  tracks: ManifestTrack[];
}

export interface AdminAudioBlob {
  id: string;
  fileName: string;
  mimeType: string;
  size: number;
  blob: Blob;
  createdAt: number;
}

const DB_NAME = 'exhale-admin-drafts';
const DB_VERSION = 1;
const BLOB_STORE = 'audioBlobs';
const ADMIN_DRAFT_MANIFEST_KEY = 'exhale.adminDraftManifest.v1';

export function buildFallbackManifest(): PlaylistManifest {
  return {
    version: 1,
    updatedAt: new Date().toISOString(),
    tracks: GENERATIVE_TRACKS.map((t) => ({
      id: t.id,
      kind: 'generative' as const,
      name: t.name,
      en: t.en,
      moodLabel: t.moodLabel,
      hue: t.hue,
      desc: t.desc,
      cover: `covers/${t.id}.webp`,
      enabled: true,
    })),
  };
}

export async function fetchOfficialManifest(): Promise<PlaylistManifest> {
  try {
    const base = import.meta.env.BASE_URL || '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}playlist.json`;
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return buildFallbackManifest();
    const data = (await res.json()) as Partial<PlaylistManifest>;
    if (!data || !Array.isArray(data.tracks) || data.tracks.length === 0) {
      return buildFallbackManifest();
    }
    return {
      version: typeof data.version === 'number' ? data.version : 1,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      tracks: data.tracks.map((t) => ({
        id: String(t.id),
        kind: t.kind === 'audio' ? 'audio' : 'generative',
        name: String(t.name || 'Untitled'),
        en: String(t.en || 'Ambient'),
        moodLabel: String(t.moodLabel || '声景'),
        hue: typeof t.hue === 'number' ? t.hue : 200,
        desc: String(t.desc || ''),
        src: typeof t.src === 'string' ? t.src : undefined,
        cover: typeof t.cover === 'string' ? t.cover : undefined,
        enabled: t.enabled !== false,
      })),
    };
  } catch {
    return buildFallbackManifest();
  }
}

export function loadAdminDraftManifest(): PlaylistManifest | null {
  try {
    const raw = localStorage.getItem(ADMIN_DRAFT_MANIFEST_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PlaylistManifest;
    if (parsed && Array.isArray(parsed.tracks)) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

export function saveAdminDraftManifest(manifest: PlaylistManifest): void {
  try {
    localStorage.setItem(ADMIN_DRAFT_MANIFEST_KEY, JSON.stringify(manifest));
  } catch {
    // ignore storage errors
  }
}

export function clearAdminDraftManifest(): void {
  try {
    localStorage.removeItem(ADMIN_DRAFT_MANIFEST_KEY);
  } catch {
    // ignore
  }
}

function openAdminDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BLOB_STORE)) {
        db.createObjectStore(BLOB_STORE, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveAdminBlob(id: string, file: File): Promise<AdminAudioBlob> {
  const rec: AdminAudioBlob = {
    id,
    fileName: file.name,
    mimeType: file.type || 'audio/mpeg',
    size: file.size,
    blob: file,
    createdAt: Date.now(),
  };
  const db = await openAdminDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(BLOB_STORE, 'readwrite');
    tx.objectStore(BLOB_STORE).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  return rec;
}

export async function getAdminBlob(id: string): Promise<AdminAudioBlob | null> {
  try {
    const db = await openAdminDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readonly');
      const req = tx.objectStore(BLOB_STORE).get(id);
      req.onsuccess = () => resolve((req.result as AdminAudioBlob) || null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function listAllAdminBlobs(): Promise<AdminAudioBlob[]> {
  try {
    const db = await openAdminDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readonly');
      const req = tx.objectStore(BLOB_STORE).getAll();
      req.onsuccess = () => resolve((req.result as AdminAudioBlob[]) || []);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function deleteAdminBlob(id: string): Promise<void> {
  try {
    const db = await openAdminDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function clearAllAdminBlobs(): Promise<void> {
  try {
    const db = await openAdminDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BLOB_STORE, 'readwrite');
      tx.objectStore(BLOB_STORE).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export function downloadManifestJson(manifest: PlaylistManifest): void {
  const cleanManifest: PlaylistManifest = {
    version: manifest.version,
    updatedAt: new Date().toISOString(),
    tracks: manifest.tracks,
  };
  const json = JSON.stringify(cleanManifest, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'playlist.json';
  a.click();
  URL.revokeObjectURL(url);
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function utf8ToBase64(text: string): string {
  const bytes = new TextEncoder().encode(text);
  return arrayBufferToBase64(bytes.buffer);
}

async function getGithubFileSha(
  owner: string,
  repo: string,
  path: string,
  branch: string,
  token: string,
): Promise<string | undefined> {
  const res = await fetch(
    `https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`,
    {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
      },
    },
  );
  if (res.status === 404) return undefined;
  if (!res.ok) {
    throw new Error(`读取仓库文件 ${path} 失败 (${res.status})`);
  }
  const data = (await res.json()) as { sha?: string };
  return data.sha;
}

async function putGithubFile(opts: {
  owner: string;
  repo: string;
  path: string;
  branch: string;
  token: string;
  contentBase64: string;
  message: string;
}): Promise<void> {
  const sha = await getGithubFileSha(opts.owner, opts.repo, opts.path, opts.branch, opts.token);
  const res = await fetch(
    `https://api.github.com/repos/${opts.owner}/${opts.repo}/contents/${opts.path}`,
    {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${opts.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: opts.message,
        content: opts.contentBase64,
        branch: opts.branch,
        ...(sha ? { sha } : {}),
      }),
    },
  );
  if (!res.ok) {
    const errBody = await res.text().catch(() => '');
    throw new Error(`推送 ${opts.path} 失败 (${res.status}): ${errBody.slice(0, 120)}`);
  }
}

export async function publishToGithub(params: {
  owner: string;
  repo: string;
  branch: string;
  token: string;
  manifest: PlaylistManifest;
  pendingBlobs: AdminAudioBlob[];
  onProgress?: (msg: string) => void;
}): Promise<PlaylistManifest> {
  const { owner, repo, branch, token, manifest, pendingBlobs, onProgress } = params;
  const updatedTracks: ManifestTrack[] = manifest.tracks.map((t) => ({ ...t }));

  for (const track of updatedTracks) {
    if (track.kind === 'audio' && (!track.src || track.src.startsWith('idb:'))) {
      const rec = pendingBlobs.find((b) => b.id === track.id);
      if (!rec) {
        throw new Error(`曲目「${track.name}」缺少本地音频缓存，请重新选择音频文件后再发布。`);
      }
      const extMatch = rec.fileName.match(/\.([a-z0-9]+)$/i);
      const ext = extMatch ? extMatch[1].toLowerCase() : 'mp3';
      const safeSlug = track.id.replace(/[^a-z0-9_-]/gi, '').slice(0, 28);
      const relSrc = `audio/${safeSlug}.${ext}`;
      const repoPath = `public/${relSrc}`;

      onProgress?.(`正在上传音频文件：${rec.fileName}…`);
      const buf = await rec.blob.arrayBuffer();
      await putGithubFile({
        owner,
        repo,
        path: repoPath,
        branch,
        token,
        contentBase64: arrayBufferToBase64(buf),
        message: `chore(audio): upload ${safeSlug}.${ext}`,
      });
      track.src = relSrc;
    }
  }

  const finalManifest: PlaylistManifest = {
    version: manifest.version + 1,
    updatedAt: new Date().toISOString(),
    tracks: updatedTracks,
  };

  onProgress?.('正在提交 public/playlist.json…');
  await putGithubFile({
    owner,
    repo,
    path: 'public/playlist.json',
    branch,
    token,
    contentBase64: utf8ToBase64(JSON.stringify(finalManifest, null, 2)),
    message: `chore(playlist): update curated playlist (${finalManifest.tracks.length} tracks)`,
  });

  onProgress?.('发布提交成功，GitHub Actions 将在约 1 分钟内自动更新线上页面。');
  return finalManifest;
}
