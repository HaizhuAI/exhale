export const MIN_NOTE_LENGTH = 2;
export const MAX_NOTE_LENGTH = 200;
export const POST_COOLDOWN_MS = 15_000;

const LAST_POST_KEY = 'exhale.lastPostAt.v1';

const BLOCKED_WORDS = [
  '傻逼',
  '操你',
  '草泥马',
  '妈的',
  '去死吧',
  '废物东西',
  '滚蛋吧',
  'fuck',
  'bitch',
  'shit',
];

export function sanitizeNoteText(raw: string): string {
  let text = raw.trim().replace(/\r\n/g, '\n');
  for (const word of BLOCKED_WORDS) {
    const escaped = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(escaped, 'gi');
    text = text.replace(re, '＊'.repeat(word.length));
  }
  return text.slice(0, MAX_NOTE_LENGTH);
}

export function getPostCooldownRemaining(): number {
  try {
    const raw = localStorage.getItem(LAST_POST_KEY);
    if (!raw) return 0;
    const elapsed = Date.now() - Number(raw);
    if (Number.isNaN(elapsed) || elapsed >= POST_COOLDOWN_MS) return 0;
    return Math.ceil((POST_COOLDOWN_MS - elapsed) / 1000);
  } catch {
    return 0;
  }
}

export function markPostTimestamp(): void {
  try {
    localStorage.setItem(LAST_POST_KEY, String(Date.now()));
  } catch {
    // ignore storage errors
  }
}

export function formatRelativeTime(timestamp: number): string {
  const diff = Math.max(0, Date.now() - timestamp);
  const mins = Math.floor(diff / 60_000);
  if (mins < 1) return '刚刚';
  if (mins < 60) return `${mins} 分钟前`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} 小时前`;
  const days = Math.floor(hours / 24);
  return `${days} 天前`;
}
