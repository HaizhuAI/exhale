export type SceneId =
  | 'mist-lake'
  | 'sunlit-sea'
  | 'spring-meadow'
  | 'rain-dusk'
  | 'starlight-night'
  | 'obsidian-halo';

export type SceneTheme = 'light' | 'dark';

export type ParticleMode = 'motes' | 'breeze' | 'warm' | 'rain' | 'stars';

export type BackdropMode = 'photo' | 'rain-glass' | 'obsidian-halo';

export interface SceneDef {
  id: SceneId;
  name: string;
  en: string;
  theme: SceneTheme;
  tag: string;
  desc: string;
  hue: number;
  image: string;
  particleMode: ParticleMode;
  scrim: string;
  fallbackBg: string;
  backdropMode?: BackdropMode;
  rainGlassImage?: string;
}

export const DEFAULT_SCENE_ID: SceneId = 'mist-lake';

export const SCENES: SceneDef[] = [
  {
    id: 'mist-lake',
    name: '晨雾森林',
    en: 'Misty Pine',
    theme: 'light',
    tag: '清新',
    desc: '薄雾与松林间的清晨湖面',
    hue: 174,
    image: 'scenes/mist-lake.webp',
    particleMode: 'motes',
    fallbackBg: '#e4eeec',
    scrim:
      'linear-gradient(180deg, rgba(242, 248, 247, 0.52) 0%, rgba(235, 244, 242, 0.42) 48%, rgba(230, 240, 238, 0.62) 100%)',
  },
  {
    id: 'sunlit-sea',
    name: '晴空海岸',
    en: 'Sunlit Sea',
    theme: 'light',
    tag: '明亮',
    desc: '微风掠过泛光的浅蓝海平线',
    hue: 202,
    image: 'scenes/sunlit-sea.webp',
    particleMode: 'breeze',
    fallbackBg: '#e3eff8',
    scrim:
      'linear-gradient(180deg, rgba(238, 246, 253, 0.48) 0%, rgba(232, 243, 251, 0.38) 48%, rgba(224, 239, 249, 0.58) 100%)',
  },
  {
    id: 'spring-meadow',
    name: '暖日花窗',
    en: 'Sunlit Window',
    theme: 'light',
    tag: '暖光',
    desc: '白纱帘与斑驳叶影的午后光线',
    hue: 30,
    image: 'scenes/spring-meadow.webp',
    particleMode: 'warm',
    fallbackBg: '#f3ede3',
    scrim:
      'linear-gradient(180deg, rgba(252, 247, 239, 0.5) 0%, rgba(248, 242, 232, 0.4) 48%, rgba(244, 236, 224, 0.6) 100%)',
  },
  {
    id: 'rain-dusk',
    name: '细雨蓝调',
    en: 'Rainy Dusk',
    theme: 'dark',
    tag: '实景细雨',
    desc: '蓝调黄昏里划过玻璃的真实毛毛细雨',
    hue: 210,
    image: 'scenes/rain-dusk.webp',
    backdropMode: 'rain-glass',
    rainGlassImage: 'scenes/rain-dusk-base.webp',
    particleMode: 'rain',
    fallbackBg: '#0c1320',
    scrim:
      'linear-gradient(180deg, rgba(8, 13, 22, 0.34) 0%, rgba(7, 12, 20, 0.32) 50%, rgba(6, 10, 18, 0.56) 100%)',
  },
  {
    id: 'starlight-night',
    name: '静谧星夜',
    en: 'Night Sky',
    theme: 'dark',
    tag: '夜色',
    desc: '群山轮廓与淡淡月雾下的微星',
    hue: 204,
    image: 'scenes/starlight-night.webp',
    particleMode: 'stars',
    fallbackBg: '#080c16',
    scrim:
      'linear-gradient(180deg, rgba(7, 10, 18, 0.46) 0%, rgba(6, 9, 16, 0.38) 50%, rgba(5, 8, 14, 0.62) 100%)',
  },
  {
    id: 'obsidian-halo',
    name: '暗黑流光',
    en: 'Obsidian Halo',
    theme: 'dark',
    tag: '流光',
    desc: '曜石黑场与虹彩流光地平线',
    hue: 256,
    image: 'scenes/obsidian-halo.webp',
    backdropMode: 'obsidian-halo',
    particleMode: 'stars',
    fallbackBg: '#040407',
    scrim:
      'linear-gradient(180deg, rgba(4, 4, 7, 0.18) 0%, rgba(4, 4, 7, 0.22) 55%, rgba(4, 4, 7, 0.54) 100%)',
  },
];

export const SCENE_MAP: Record<SceneId, SceneDef> = SCENES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<SceneId, SceneDef>,
);

export function resolveSceneUrl(relPath: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  return `${normalizedBase}${relPath.replace(/^\.?\//, '')}`;
}
