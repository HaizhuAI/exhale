const PREFIXES = [
  '匿名的',
  '夜航的',
  '晚风里的',
  '失眠的',
  '路过的',
  '折纸的',
  '听雨的',
  '漂流的',
  '微亮的',
  '安静的',
  '慢半拍的',
  '躲进云里的',
];

const NOUNS = [
  '鲸鱼',
  '猫',
  '小行星',
  '灯塔',
  '纸飞机',
  '月亮',
  '银杏叶',
  '气泡水',
  '萤火虫',
  '慢列车',
  '海鸥',
  '信号灯',
];

export function generateAnonName(): string {
  const prefix = PREFIXES[Math.floor(Math.random() * PREFIXES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  const tag = String(Math.floor(100 + Math.random() * 9000)).padStart(4, '0');
  return `${prefix}${noun} #${tag}`;
}
