import { useState, type DragEvent, type FormEvent } from 'react';
import { usePlayer } from '../../audio/PlayerContext';
import { Annot } from '../Annot';
import { Visualizer } from './Visualizer';

export function Playlist() {
  const {
    tracks,
    currentTrack,
    isPlaying,
    isExternalUrlActive,
    selectTrack,
    toggle,
    addFiles,
    addUrl,
    removeCustomTrack,
    statusError,
  } = usePlayer();

  const [dragOver, setDragOver] = useState(false);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files?.length) {
      const added = await addFiles(e.dataTransfer.files);
      setUploadMsg(added > 0 ? `已添加 ${added} 首本地音轨` : '未检测到可用的音频文件');
    }
  };

  const handleUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleaned = urlInput.trim();
    if (!cleaned) return;
    if (!/^https?:\/\//i.test(cleaned)) {
      setUploadMsg('请输入以 http:// 或 https:// 开头的有效音频直链');
      return;
    }
    addUrl(cleaned, nameInput.trim() || undefined);
    setUrlInput('');
    setNameInput('');
    setUploadMsg('已添加外链音轨到歌单');
  };

  return (
    <section id="sound" className="section">
      <div className="shell">
        <div className="section-header">
          <div>
            <div className="section-index">04 / 声景与歌单</div>
            <h2 className="section-title">
              声音 <em>/ Soundscape</em>
            </h2>
            <p className="section-sub">
              内置五段实时合成的氛围声景，你也可以拖入本地音乐或粘贴音频直链，拼出属于今夜的歌单。
            </p>
          </div>
          <span className="mono-label">WEB AUDIO SYNTH // CUSTOM STREAM</span>
        </div>

        <div className="sound-layout">
          <div className="playlist-list">
            {tracks.map((track, idx) => {
              const active = track.id === currentTrack.id;
              return (
                <div
                  key={track.id}
                  className={`playlist-row ${active ? 'is-current' : ''}`}
                >
                  <button
                    type="button"
                    style={{ display: 'contents', textAlign: 'left' }}
                    onClick={() => (active ? void toggle() : void selectTrack(track.id))}
                    data-cursor="hover"
                  >
                    <span className="playlist-idx">
                      {active && isPlaying ? '▶' : String(idx + 1).padStart(2, '0')}
                    </span>

                    <div>
                      <div className="playlist-title-main">
                        <span>{track.name}</span>
                        <span className="playlist-title-en">{track.en}</span>
                      </div>
                      <div className="playlist-sub">{track.desc}</div>
                    </div>

                    <span className="playlist-tag">{track.moodLabel}</span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {active && (
                        <Visualizer
                          isPlaying={isPlaying}
                          isExternalUrlActive={isExternalUrlActive}
                          bars={16}
                          width={56}
                          height={18}
                        />
                      )}
                      <span className="playlist-len">
                        {track.kind === 'generative' ? '∞' : track.kind === 'blob' ? 'LOCAL' : 'URL'}
                      </span>
                    </div>
                  </button>

                  {track.kind !== 'generative' && (
                    <button
                      type="button"
                      className="playlist-del"
                      onClick={() => void removeCustomTrack(track.id)}
                      aria-label={`移除 ${track.name}`}
                      data-cursor="hover"
                    >
                      删除
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <Annot className="sound-add-card" label="ADD_AUDIO // LOCAL & URL" always>
            <h3 style={{ margin: '0 0 8px', fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 400 }}>
              添加你的声音
            </h3>
            <p style={{ margin: '0 0 16px', fontSize: 13, color: 'var(--muted)' }}>
              支持本地文件与音频直链；文件仅保存在你的浏览器中。
            </p>

            <div
              className={`dropzone ${dragOver ? 'is-drag' : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => void handleDrop(e)}
            >
              <input
                type="file"
                accept="audio/*"
                multiple
                aria-label="选择本地音频文件"
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void addFiles(e.target.files).then((n) => {
                      setUploadMsg(n > 0 ? `已添加 ${n} 首本地音轨` : '未检测到可用的音频文件');
                    });
                  }
                }}
              />
              <span style={{ fontSize: 14, color: 'var(--text)' }}>点击或拖入本地音频文件</span>
              <span className="mono-label">MP3 / OGG / M4A / WAV / FLAC</span>
            </div>

            <form className="url-form" onSubmit={handleUrlSubmit}>
              <input
                type="url"
                className="wall-search"
                style={{ width: '100%' }}
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="粘贴音频直链 (mp3/ogg)"
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <input
                  type="text"
                  className="wall-search"
                  style={{ flex: 1 }}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="曲目名称（可选）"
                />
                <button type="submit" className="btn-pill is-primary" data-cursor="hover">
                  添加直链
                </button>
              </div>
            </form>

            {uploadMsg && (
              <p className="mono-label" style={{ marginTop: 12, color: 'var(--accent)' }}>
                {uploadMsg}
              </p>
            )}
            {statusError && (
              <p style={{ marginTop: 10, fontSize: 12.5, color: '#ff9696' }}>{statusError}</p>
            )}
          </Annot>
        </div>
      </div>
    </section>
  );
}
