export type MoodId = 'calm' | 'sad' | 'angry' | 'anxious' | 'tired' | 'happy';

export interface MoodDef {
  id: MoodId;
  label: string;
  en: string;
  hue: number;
  desc: string;
  trackId: string;
}

export const MOODS: MoodDef[] = [
  {
    id: 'calm',
    label: '平静',
    en: 'Calm',
    hue: 190,
    desc: '风停在湖面上',
    trackId: 'dusk',
  },
  {
    id: 'sad',
    label: '难过',
    en: 'Blue',
    hue: 230,
    desc: '允许自己下一场雨',
    trackId: 'rain',
  },
  {
    id: 'angry',
    label: '愤怒',
    en: 'Rage',
    hue: 0,
    desc: '把火交给我',
    trackId: 'pulse',
  },
  {
    id: 'anxious',
    label: '焦虑',
    en: 'Anxious',
    hue: 38,
    desc: '先呼吸，再说',
    trackId: 'abyss',
  },
  {
    id: 'tired',
    label: '疲惫',
    en: 'Drained',
    hue: 270,
    desc: '今天辛苦了',
    trackId: 'stardust',
  },
  {
    id: 'happy',
    label: '开心',
    en: 'Glow',
    hue: 145,
    desc: '把光分一点出去',
    trackId: 'stardust',
  },
];

export const MOOD_MAP: Record<MoodId, MoodDef> = MOODS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<MoodId, MoodDef>,
);
