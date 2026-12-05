import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { usePlayer } from '../../audio/PlayerContext';
import {
  downloadManifestJson,
  listAllAdminBlobs,
  publishToGithub,
  type ManifestTrack,
} from '../../audio/playlistStore';
import { Annot } from '../Annot';
import './AdminModal.css';

interface AdminModalProps {
  open: boolean;
  onClose: () => void;
}

const GH_PAT_SESSION_KEY = 'exhale.adminGhPat.v1';

function readSessionPat(): string {
  try {
    return sessionStorage.getItem(GH_PAT_SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function AdminModal({ open, onClose }: AdminModalProps) {
  const {
    isAdmin,
    hasAdminDraft,
    activeManifest,
    allManifestTracks,
    authenticateAdmin,
    logoutAdmin,
    updateAdminManifest,
    addAdminFileTrack,
    addAdminUrlTrack,
    removeAdminTrack,
    resetAdminDraft,
    applyPublishedManifest,
    selectTrack,
  } = usePlayer();

  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [sourceMode, setSourceMode] = useState<'file' | 'url'>('file');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [enInput, setEnInput] = useState('');
  const [moodInput, setMoodInput] = useState('夜色');
  const [descInput, setDescInput] = useState('');
  const [coverInput, setCoverInput] = useState('');
  const [hueInput, setHueInput] = useState(200);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editTag, setEditTag] = useState('');

  const [ghOwner, setGhOwner] = useState('HaizhuAI');
  const [ghRepo, setGhRepo] = useState('exhale');
  const [ghBranch, setGhBranch] = useState('main');
  const [ghToken, setGhToken] = useState(readSessionPat);
  const [showGhSync, setShowGhSync] = useState(false);

  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    if (!open) return;
    setAuthError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleAuth = (e: FormEvent) => {
    e.preventDefault();
    if (authenticateAdmin(passcode)) {
      setAuthError(null);
      setPasscode('');
    } else {
      setAuthError('校验码不正确，请重试。');
    }
  };

  const handleAddTrack = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    const meta = {
      name: nameInput,
      en: enInput,
      moodLabel: moodInput,
      desc: descInput,
      hue: hueInput,
      cover: coverInput,
    };
    if (sourceMode === 'file') {
      if (!selectedFile) {
        setStatusMsg('请先选择一个音频文件。');
        return;
      }
      await addAdminFileTrack(selectedFile, meta);
      setSelectedFile(null);
      setStatusMsg('已加入管理员预览歌单，可立即试听，发布后对所有访客生效。');
    } else {
      const cleaned = urlInput.trim();
      if (!cleaned) {
        setStatusMsg('请输入音频 URL 或仓库相对路径（例如 audio/night.mp3）。');
        return;
      }
      addAdminUrlTrack(cleaned, meta);
      setUrlInput('');
      setStatusMsg('已添加音频直链到歌单草稿。');
    }
    setNameInput('');
    setEnInput('');
    setDescInput('');
    setCoverInput('');
  };

  const moveTrack = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= allManifestTracks.length) return;
    const copy = [...allManifestTracks];
    const [item] = copy.splice(idx, 1);
    copy.splice(nextIdx, 0, item);
    updateAdminManifest({ ...activeManifest, tracks: copy });
  };

  const toggleEnabled = (id: string) => {
    const copy = allManifestTracks.map((t) =>
      t.id === id ? { ...t, enabled: !t.enabled } : t,
    );
    updateAdminManifest({ ...activeManifest, tracks: copy });
  };

  const startEdit = (t: ManifestTrack) => {
    setEditingId(t.id);
    setEditName(t.name);
    setEditDesc(t.desc);
    setEditTag(t.moodLabel);
  };

  const saveEdit = (id: string) => {
    const copy = allManifestTracks.map((t) =>
      t.id === id
        ? {
            ...t,
            name: editName.trim() || t.name,
            desc: editDesc.trim(),
            moodLabel: editTag.trim() || t.moodLabel,
          }
        : t,
    );
    updateAdminManifest({ ...activeManifest, tracks: copy });
    setEditingId(null);
  };

  const handleCopyJson = async () => {
    const clean = JSON.stringify(
      { ...activeManifest, updatedAt: new Date().toISOString() },
      null,
      2,
    );
    try {
      await navigator.clipboard.writeText(clean);
      setStatusMsg('已复制 playlist.json 内容到剪贴板。');
    } catch {
      setStatusMsg('剪贴板不可用，请点击“导出 playlist.json”下载文件。');
    }
  };

  const handleGithubPublish = async (e: FormEvent) => {
    e.preventDefault();
    if (!ghToken.trim()) {
      setStatusMsg('请输入具有仓库 Contents 写权限的 GitHub Token。');
      return;
    }
    try {
      sessionStorage.setItem(GH_PAT_SESSION_KEY, ghToken.trim());
    } catch {
      // ignore
    }
    setPublishing(true);
    setStatusMsg('正在准备上传…');
    try {
      const pendingBlobs = await listAllAdminBlobs();
      const published = await publishToGithub({
        owner: ghOwner.trim(),
        repo: ghRepo.trim(),
        branch: ghBranch.trim() || 'main',
        token: ghToken.trim(),
        manifest: activeManifest,
        pendingBlobs,
        onProgress: (m) => setStatusMsg(m),
      });
      await applyPublishedManifest(published);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'GitHub 发布失败');
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="管理员歌单控制台"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <Annot className="admin-panel glass" label="ADMIN // CURATED_PLAYLIST" always>
        <div className="modal-header">
          <div>
            <span className="mono-label" style={{ color: 'var(--accent)' }}>
              CURATOR ACCESS ONLY
            </span>
            <h3 className="modal-title">管理员歌单控制台</h3>
          </div>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label="关闭管理员面板"
            data-cursor="hover"
          >
            <X size={15} strokeWidth={1.6} />
          </button>
        </div>

        {!isAdmin ? (
          <form className="admin-auth-box" onSubmit={handleAuth}>
            <p style={{ margin: 0, fontSize: 13.5, color: 'var(--muted)' }}>
              歌单仅限管理员维护与发布，普通访客不可自行导入音频。请输入管理员校验码进入控制台（可通过环境变量{' '}
              <code>VITE_ADMIN_PASSCODE</code> 自定义，默认值为 <code>exhale-admin</code>）。
            </p>
            <input
              type="password"
              className="admin-input"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="输入管理员校验码"
              autoFocus
            />
            {authError && (
              <div style={{ color: '#ff8e8e', fontSize: 12.5 }}>{authError}</div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className="btn-pill" onClick={onClose}>
                取消
              </button>
              <button type="submit" className="btn-pill is-primary">
                验证进入
              </button>
            </div>
          </form>
        ) : (
          <div>
            <div className="admin-status-row">
              <div className="mono-label">
                已认证管理员 · 共 {allManifestTracks.length} 首曲目
                {hasAdminDraft && (
                  <span style={{ color: 'var(--accent)', marginLeft: 10 }}>
                    · 含本地预览草稿
                  </span>
                )}
              </div>
              <button
                type="button"
                className="admin-mini-btn"
                onClick={() => {
                  logoutAdmin();
                  onClose();
                }}
              >
                退出管理员
              </button>
            </div>

            <div className="admin-track-list">
              {allManifestTracks.map((t, idx) => (
                <div
                  key={t.id}
                  className={`admin-track-row ${!t.enabled ? 'is-disabled' : ''}`}
                >
                  <div>
                    {editingId === t.id ? (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div className="admin-grid-2">
                          <input
                            type="text"
                            className="admin-input"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="曲目名"
                          />
                          <input
                            type="text"
                            className="admin-input"
                            value={editTag}
                            onChange={(e) => setEditTag(e.target.value)}
                            placeholder="标签"
                          />
                        </div>
                        <input
                          type="text"
                          className="admin-input"
                          value={editDesc}
                          onChange={(e) => setEditDesc(e.target.value)}
                          placeholder="描述"
                        />
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="admin-mini-btn is-on"
                            onClick={() => saveEdit(t.id)}
                          >
                            保存
                          </button>
                          <button
                            type="button"
                            className="admin-mini-btn"
                            onClick={() => setEditingId(null)}
                          >
                            取消
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div style={{ fontSize: 14, fontWeight: 500 }}>
                          {String(idx + 1).padStart(2, '0')} · {t.name}{' '}
                          <span style={{ color: 'var(--muted)', fontSize: 12 }}>
                            ({t.en} · {t.moodLabel})
                          </span>
                        </div>
                        <div className="mono-label" style={{ marginTop: 3 }}>
                          {t.kind === 'generative'
                            ? 'BUILTIN SYNTH'
                            : t.src?.startsWith('idb:')
                              ? 'DRAFT FILE'
                              : t.src}
                        </div>
                      </>
                    )}
                  </div>

                  <div className="admin-track-actions">
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => void selectTrack(t.id)}
                      title="试听"
                      aria-label={`试听 ${t.name}`}
                    >
                      <Play size={11} fill="currentColor" strokeWidth={0} />
                    </button>
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => moveTrack(idx, -1)}
                      disabled={idx === 0}
                      aria-label="上移"
                    >
                      <ArrowUp size={11} strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => moveTrack(idx, 1)}
                      disabled={idx === allManifestTracks.length - 1}
                      aria-label="下移"
                    >
                      <ArrowDown size={11} strokeWidth={1.7} />
                    </button>
                    <button
                      type="button"
                      className={`admin-mini-btn ${t.enabled ? 'is-on' : ''}`}
                      onClick={() => toggleEnabled(t.id)}
                    >
                      {t.enabled ? '已上架' : '已隐藏'}
                    </button>
                    <button
                      type="button"
                      className="admin-mini-btn"
                      onClick={() => startEdit(t)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <Pencil size={10.5} strokeWidth={1.6} />
                      <span>编辑</span>
                    </button>
                    {t.kind === 'audio' && (
                      <button
                        type="button"
                        className="admin-mini-btn is-danger"
                        onClick={() => void removeAdminTrack(t.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <Trash2 size={10.5} strokeWidth={1.6} />
                        <span>删除</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form className="admin-section-box" onSubmit={(e) => void handleAddTrack(e)}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                <span className="mono-label" style={{ color: 'var(--text)' }}>
                  上传 / 添加管理员音轨
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button
                    type="button"
                    className={`admin-mini-btn ${sourceMode === 'file' ? 'is-on' : ''}`}
                    onClick={() => setSourceMode('file')}
                  >
                    本地音频上传
                  </button>
                  <button
                    type="button"
                    className={`admin-mini-btn ${sourceMode === 'url' ? 'is-on' : ''}`}
                    onClick={() => setSourceMode('url')}
                  >
                    直链 / 仓库路径
                  </button>
                </div>
              </div>

              {sourceMode === 'file' ? (
                <div style={{ marginBottom: 10 }}>
                  <input
                    type="file"
                    accept="audio/*"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                </div>
              ) : (
                <input
                  type="text"
                  className="admin-input"
                  style={{ marginBottom: 10 }}
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                  placeholder="https://... 或 public/audio 相对路径（如 audio/midnight.mp3）"
                />
              )}

              <div className="admin-grid-2">
                <input
                  type="text"
                  className="admin-input"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="曲目名称（如 凌晨电台）"
                />
                <input
                  type="text"
                  className="admin-input"
                  value={enInput}
                  onChange={(e) => setEnInput(e.target.value)}
                  placeholder="英文副题（如 Midnight FM）"
                />
                <input
                  type="text"
                  className="admin-input"
                  value={moodInput}
                  onChange={(e) => setMoodInput(e.target.value)}
                  placeholder="标签（如 夜色）"
                />
                <input
                  type="text"
                  className="admin-input"
                  value={descInput}
                  onChange={(e) => setDescInput(e.target.value)}
                  placeholder="一句话描述"
                />
              </div>

              <input
                type="text"
                className="admin-input"
                style={{ marginTop: 10 }}
                value={coverInput}
                onChange={(e) => setCoverInput(e.target.value)}
                placeholder="封面图片 URL（可选，支持 https:// 或 covers/xxx.webp）"
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, gap: 12, flexWrap: 'wrap' }}>
                <label className="mono-label" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span>光影色相 ({hueInput}°)</span>
                  <input
                    type="range"
                    min={0}
                    max={360}
                    value={hueInput}
                    onChange={(e) => setHueInput(Number(e.target.value))}
                  />
                </label>

                <button type="submit" className="btn-pill is-primary">
                  <Plus size={13} strokeWidth={1.6} />
                  <span>添加到歌单草稿</span>
                </button>
              </div>
            </form>

            <div className="admin-section-box">
              <div className="mono-label" style={{ color: 'var(--text)', marginBottom: 10 }}>
                发布至全站访客
              </div>
              <div className="admin-publish-row">
                <button
                  type="button"
                  className="btn-pill"
                  onClick={() => downloadManifestJson(activeManifest)}
                >
                  <Download size={13} strokeWidth={1.6} />
                  <span>导出 playlist.json</span>
                </button>
                <button type="button" className="btn-pill" onClick={() => void handleCopyJson()}>
                  <Copy size={13} strokeWidth={1.6} />
                  <span>复制 JSON</span>
                </button>
                <button
                  type="button"
                  className={`btn-pill ${showGhSync ? 'is-active' : 'is-primary'}`}
                  onClick={() => setShowGhSync((s) => !s)}
                >
                  <Upload size={13} strokeWidth={1.6} />
                  <span>{showGhSync ? '收起 GitHub 同步' : '直接发布到 GitHub Pages'}</span>
                </button>
                {hasAdminDraft && (
                  <button
                    type="button"
                    className="btn-pill"
                    onClick={() => {
                      void resetAdminDraft();
                      setStatusMsg('已丢弃草稿并恢复为线上正式歌单。');
                    }}
                  >
                    <RotateCcw size={13} strokeWidth={1.6} />
                    <span>重置草稿</span>
                  </button>
                )}
              </div>

              {showGhSync && (
                <form
                  onSubmit={(e) => void handleGithubPublish(e)}
                  style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
                >
                  <div className="admin-grid-2">
                    <input
                      type="text"
                      className="admin-input"
                      value={`${ghOwner}/${ghRepo}`}
                      onChange={(e) => {
                        const [o, r] = e.target.value.split('/');
                        setGhOwner(o || '');
                        setGhRepo(r || '');
                      }}
                      placeholder="owner/repo"
                    />
                    <input
                      type="text"
                      className="admin-input"
                      value={ghBranch}
                      onChange={(e) => setGhBranch(e.target.value)}
                      placeholder="分支名（main）"
                    />
                  </div>
                  <input
                    type="password"
                    className="admin-input"
                    value={ghToken}
                    onChange={(e) => setGhToken(e.target.value)}
                    placeholder="输入具备 Contents 读写权限的 GitHub Token (PAT，仅暂存当前会话)"
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button
                      type="submit"
                      className="btn-pill is-primary"
                      disabled={publishing}
                    >
                      {publishing ? '正在同步到 GitHub…' : '上传音频并提交更新'}
                    </button>
                  </div>
                </form>
              )}

              {statusMsg && (
                <p className="mono-label" style={{ margin: '12px 0 0', color: 'var(--accent)' }}>
                  {statusMsg}
                </p>
              )}
            </div>
          </div>
        )}
      </Annot>
    </div>
  );
}
