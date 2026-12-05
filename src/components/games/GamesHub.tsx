import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Annot } from '../Annot';
import { Breathe } from './Breathe';
import { BubbleWrap } from './BubbleWrap';
import { GlassSmash } from './GlassSmash';
import { Incinerator } from './Incinerator';
import { ScreamJar } from './ScreamJar';
import './Games.css';

type GameId = 'bubbles' | 'incinerator' | 'smash' | 'scream' | 'breathe';

interface GameMeta {
  id: GameId;
  index: string;
  name: string;
  en: string;
  desc: string;
}

const GAMES: GameMeta[] = [
  {
    id: 'bubbles',
    index: 'G-01',
    name: '无尽泡泡纸',
    en: 'Bubble Wrap',
    desc: '指尖划过就能一排排捏爆，脆响减压。',
  },
  {
    id: 'incinerator',
    index: 'G-02',
    name: '情绪焚化炉',
    en: 'Worry Incinerator',
    desc: '写下那件烦心事，看着文字化作火星飘散。',
  },
  {
    id: 'smash',
    index: 'G-03',
    name: '砸碎它',
    en: 'Glass Smash',
    desc: '把讨厌的一切刻在玻璃上，一寸寸敲碎。',
  },
  {
    id: 'scream',
    index: 'G-04',
    name: '尖叫罐',
    en: 'Scream Jar',
    desc: '对着麦克风呐喊，或长按空格蓄力撑破它。',
  },
  {
    id: 'breathe',
    index: 'G-05',
    name: '呼吸引导',
    en: '4-7-8 Breathe',
    desc: '跟着缓缓明灭的光环，把心率降下来。',
  },
];

function TilePreview({ id }: { id: GameId }) {
  if (id === 'bubbles') {
    return (
      <div className="prev-bubbles" aria-hidden="true">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    );
  }
  if (id === 'incinerator') {
    return (
      <div className="prev-embers" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
      </div>
    );
  }
  if (id === 'smash') {
    return (
      <svg width="86" height="58" viewBox="0 0 86 58" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="80" height="52" rx="6" stroke="rgba(255,255,255,0.16)" strokeWidth="0.9" />
        <path
          d="M44 28 L19 10 M44 28 L71 13 M44 28 L66 49 M44 28 L15 44 M29 18 L34 9 M57 38 L49 51"
          stroke="rgba(236,236,239,0.52)"
          strokeWidth="0.85"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  if (id === 'scream') {
    return (
      <div className="prev-wave-frame" aria-hidden="true">
        <span />
        <span />
        <span />
        <span />
        <span />
      </div>
    );
  }
  return (
    <div className="prev-breathe-wrap" aria-hidden="true">
      <div className="prev-breathe-outer" />
      <div className="prev-breathe-ring" />
    </div>
  );
}

export function GamesHub() {
  const [activeId, setActiveId] = useState<GameId | null>(null);
  const activeGame = GAMES.find((g) => g.id === activeId) || null;

  useEffect(() => {
    if (!activeId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveId(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeId]);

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
              如果文字不够表达，试试用指尖、声音或一次慢呼吸，把积压在胸口的情绪拆解掉。
            </p>
          </div>
          <span className="mono-label">05 MODULES // INTERACTIVE</span>
        </div>

        <div className="games-grid">
          {GAMES.map((game) => (
            <Annot key={game.id}>
              <motion.button
                type="button"
                layoutId={`game-tile-${game.id}`}
                className="game-tile"
                onClick={() => setActiveId(game.id)}
                data-cursor="hover"
              >
                <div className="game-tile-head">
                  <span className="game-tile-idx">{game.index}</span>
                  <span className="mono-label">{game.en}</span>
                </div>

                <div className="game-tile-preview">
                  <TilePreview id={game.id} />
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
              className="game-modal-panel glass"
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
              </Annot>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
