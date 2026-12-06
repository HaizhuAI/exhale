import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Annot } from '../Annot';
import { Breathe } from './Breathe';
import { BubbleWrap } from './BubbleWrap';
import { EmbeddedGameFrame } from './EmbeddedGameFrame';
import { GlassSmash } from './GlassSmash';
import { Incinerator } from './Incinerator';
import { ScreamJar } from './ScreamJar';
import { WoodenFish } from './WoodenFish';
import './Games.css';

type GameCategory = 'all' | 'vent' | 'puzzle' | 'zen';

type GameId =
  | 'bubbles'
  | 'incinerator'
  | 'smash'
  | 'scream'
  | 'breathe'
  | 'woodfish'
  | 'sand'
  | '2048'
  | 'breaker'
  | 'ripple';

interface GameMeta {
  id: GameId;
  numeral: string;
  index: string;
  name: string;
  en: string;
  desc: string;
  category: Exclude<GameCategory, 'all'>;
  embeddedFile?: string;
  embeddedHint?: string;
}

const CATEGORIES: Array<{ id: GameCategory; label: string }> = [
  { id: 'all', label: '全部' },
  { id: 'vent', label: '情绪发泄' },
  { id: 'puzzle', label: '趣味益智' },
  { id: 'zen', label: '治愈禅意' },
];

const GAMES: GameMeta[] = [
  {
    id: 'bubbles',
    numeral: '01',
    index: 'G-01',
    name: '无尽泡泡纸',
    en: 'Bubble Wrap',
    desc: '指尖划过就能一排排捏爆，脆响减压。',
    category: 'vent',
  },
  {
    id: 'incinerator',
    numeral: '02',
    index: 'G-02',
    name: '情绪焚化炉',
    en: 'Worry Incinerator',
    desc: '写下那件烦心事，看着文字化作火星飘散。',
    category: 'vent',
  },
  {
    id: 'smash',
    numeral: '03',
    index: 'G-03',
    name: '砸碎它',
    en: 'Glass Smash',
    desc: '把讨厌的一切刻在玻璃上，一寸寸敲碎。',
    category: 'vent',
  },
  {
    id: 'scream',
    numeral: '04',
    index: 'G-04',
    name: '尖叫罐',
    en: 'Scream Jar',
    desc: '对着麦克风呐喊，或长按空格蓄力撑破它。',
    category: 'vent',
  },
  {
    id: 'breathe',
    numeral: '05',
    index: 'G-05',
    name: '呼吸引导',
    en: '4-7-8 Breathe',
    desc: '跟着缓缓明灭的光环，把心率降下来。',
    category: 'zen',
  },
  {
    id: 'woodfish',
    numeral: '06',
    index: 'G-06',
    name: '电子木鱼',
    en: 'Zen Woodblock',
    desc: '温润声波敲击，烦恼 -1，功德与平静 +1。',
    category: 'zen',
  },
  {
    id: 'sand',
    numeral: '07',
    index: 'G-07',
    name: '流沙禅园',
    en: 'Falling Sand',
    desc: '用细沙、流水、绿芽与微火堆叠一座指尖沙盘。',
    category: 'zen',
    embeddedFile: 'falling-sand.html',
    embeddedHint: '在画布上拖动画笔倾倒细沙、水流与种子，观察颗粒物理流动。',
  },
  {
    id: '2048',
    numeral: '08',
    index: 'G-08',
    name: '2048 柔光版',
    en: 'Soft 2048',
    desc: '专注的数字滑块合并游戏，用小节奏转移焦虑。',
    category: 'puzzle',
    embeddedFile: 'game-2048.html',
    embeddedHint: '使用方向键、WASD 或手指滑动合并相同数字方格，支持单步撤回。',
  },
  {
    id: 'breaker',
    numeral: '09',
    index: 'G-09',
    name: '棱镜打砖块',
    en: 'Prism Breaker',
    desc: '极简玻璃棱镜弹球消砖，爽快击碎杂念。',
    category: 'puzzle',
    embeddedFile: 'brick-breaker.html',
    embeddedHint: '移动鼠标或左右方向键控制挡板，点击画布或空格发射弹球。',
  },
  {
    id: 'ripple',
    numeral: '10',
    index: 'G-10',
    name: '涟漪音画',
    en: 'Ripple Synth',
    desc: '轻触平静水面化作同心圆涟漪，拨响五声音阶琴音。',
    category: 'zen',
    embeddedFile: 'ripple-pond.html',
    embeddedHint: '点击或划过水面泛起涟漪与五声琴音，也可开启自动落雨模式。',
  },
];

export function GamesHub() {
  const [category, setCategory] = useState<GameCategory>('all');
  const [activeId, setActiveId] = useState<GameId | null>(null);
  const [iframeExpanded, setIframeExpanded] = useState(false);

  const visibleGames = useMemo(() => {
    if (category === 'all') return GAMES;
    return GAMES.filter((g) => g.category === category);
  }, [category]);

  const activeGame = GAMES.find((g) => g.id === activeId) || null;

  useEffect(() => {
    if (!activeId) {
      delete document.body.dataset.gameModal;
      setIframeExpanded(false);
      return;
    }

    document.body.dataset.gameModal = 'true';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };

    const onMessage = (e: MessageEvent) => {
      if (e.data && typeof e.data === 'object' && e.data.type === 'exhale-close-modal') {
        setActiveId(null);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('message', onMessage);
    return () => {
      delete document.body.dataset.gameModal;
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('message', onMessage);
    };
  }, [activeId]);

  const countFor = (cat: GameCategory) =>
    cat === 'all' ? GAMES.length : GAMES.filter((g) => g.category === cat).length;

  return (
    <section id="games" className="section">
      <div className="shell">
        <div className="section-header">
          <div>
            <div className="section-index">03 / 交互释放</div>
            <h2 className="section-title">
              解压室 <em>/ Relief Room</em>
            </h2>
            <p className="section-sub">
              如果文字不够表达，试试用指尖、声音或沉浸小游戏把注意力温柔地接住。包含原生交互与可独立运行的 HTML5 游戏源码。
            </p>
          </div>
          <span className="mono-label">10 MODULES // NATIVE + EMBEDDED</span>
        </div>

        <div className="games-filters" role="tablist" aria-label="小游戏分类">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={category === cat.id}
              className={`btn-pill ${category === cat.id ? 'is-primary' : ''}`}
              style={{ padding: '7px 14px', fontSize: 12.5 }}
              onClick={() => setCategory(cat.id)}
              data-cursor="hover"
            >
              <span>{cat.label}</span>
              <span className="mono-label" style={{ fontSize: 10, color: 'inherit', opacity: 0.78 }}>
                ({countFor(cat.id)})
              </span>
            </button>
          ))}
        </div>

        <div className="games-grid">
          {visibleGames.map((game) => (
            <Annot key={game.id}>
              <motion.button
                type="button"
                layoutId={`game-tile-${game.id}`}
                className="game-tile"
                onClick={() => setActiveId(game.id)}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
                  e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
                }}
                data-cursor="hover"
              >
                <div className="game-tile-head">
                  <span className="game-tile-idx">{game.index}</span>
                  <span className="game-tile-head-right">
                    {game.embeddedFile && <span className="game-tile-badge">独立源码</span>}
                    <span className="mono-label">{game.en}</span>
                  </span>
                </div>

                <div className="game-tile-editorial" aria-hidden="true">
                  <span className="game-tile-numeral">{game.numeral}</span>
                  <span className="game-tile-rule" />
                </div>

                <div>
                  <h3 className="game-tile-title">{game.name}</h3>
                  <p className="game-tile-desc">{game.desc}</p>
                </div>
              </motion.button>
            </Annot>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {activeGame && (
          <motion.div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={activeGame.name}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setActiveId(null);
            }}
          >
            <motion.div
              layoutId={`game-tile-${activeGame.id}`}
              transition={{ type: 'spring', stiffness: 360, damping: 32 }}
              className={`game-modal-panel glass beam-frame ${activeGame.embeddedFile ? 'is-embedded' : ''} ${
                activeGame.embeddedFile && iframeExpanded ? 'is-expanded' : ''
              }`}
            >
              <Annot label={`${activeGame.index} // ${activeGame.en.toUpperCase()}`} always>
                <div className="modal-header">
                  <div>
                    <span className="mono-label" style={{ color: 'var(--accent)' }}>
                      {activeGame.index} · {activeGame.en}
                    </span>
                    <h3 className="modal-title">{activeGame.name}</h3>
                  </div>
                  <button
                    type="button"
                    className="modal-close"
                    onClick={() => setActiveId(null)}
                    aria-label="关闭解压游戏"
                    data-cursor="hover"
                  >
                    <X size={15} strokeWidth={1.6} />
                  </button>
                </div>

                {activeGame.id === 'bubbles' && <BubbleWrap />}
                {activeGame.id === 'incinerator' && <Incinerator />}
                {activeGame.id === 'smash' && <GlassSmash />}
                {activeGame.id === 'scream' && <ScreamJar />}
                {activeGame.id === 'breathe' && <Breathe />}
                {activeGame.id === 'woodfish' && <WoodenFish />}
                {activeGame.embeddedFile && (
                  <EmbeddedGameFrame
                    file={activeGame.embeddedFile}
                    title={activeGame.name}
                    hint={activeGame.embeddedHint || activeGame.desc}
                    expanded={iframeExpanded}
                    onToggleExpand={() => setIframeExpanded((v) => !v)}
                  />
                )}
              </Annot>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
