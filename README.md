# EXHALE · 呼出

沉浸式情绪释放与匿名表达空间 — An interactive dark-luxury sanctuary for emotional release, anonymous sticky notes, cathartic mini-games, and curated ambient soundscapes.

- **在线体验 Live Site**: https://haizhuai.github.io/exhale/
- **源码仓库 Repository**: https://github.com/HaizhuAI/exhale

---

## 核心功能 Features

1. **沉浸式 3D 线框开屏入场 (`IntroGate`)**
   - 灵感源自 `willdphan/willphan-skills` 的 `ui-wireframe-reveal`：以 3D 透视俯角自绘页面线框、尺度标注与地板点阵，随后升起玻璃浮雕区块并平滑放平展开。
   - 点击「戴上耳机 · 进入」即满足浏览器音频策略并实现音乐自动淡入播放；同时提供「静音进入」与「跳过动画」。

2. **沉浸序幕与此刻呼出 (`01 / Sanctuary`)**
   - 极简克制的夜间氛围序幕，随当前曲目自动微调柔和低饱和极光与微粒呼吸，避免花哨色球打断沉浸感。
   - 提供「此刻呼出」即时发泄区，写下一句话可直接「当场烧掉」（Canvas 火星粒子消散 + 暖心回响）或「放进树洞」。

3. **匿名便利贴树洞墙 (`02 / The Wall`)**
   - 灵感源自 `inspora.design` 的暗调画廊排版与细线元数据系统，采用响应式瀑布流布局。
   - 支持标签筛选、最新/最暖排序、关键词搜索、随机抽取一条、3D 悬停倾斜与高光追踪。
   - 支持「抱抱」（每台设备限一次，附带粒子动效）与沉浸式「燃烧销毁」（Canvas 火星向上侵蚀消散并伴随音效）。
   - 默认预置 36 条贴近生活的中文匿名便利贴；所有发帖与状态默认保存在本地浏览器（`localStorage`），并支持零改造切换至 Supabase 多人共享。

4. **交互式解压室 (`03 / Relief Room`)**
   - **G-01 无尽泡泡纸**：支持点击或按住连续划动捏爆，带独立带通滤波爆破音效与换纸重置。
   - **G-02 情绪焚化炉**：写下烦恼字条并投入炉中，字符拆解飞升为火星灰烬并展示暖心回响。
   - **G-03 砸碎它**：可在玻璃上刻字，每次点击生成真实放射状分叉裂纹，满 12 次或双击整块碎裂坠落。
   - **G-04 尖叫罐**：支持请求麦克风音量吹喊蓄力，或直接按住按钮 / 空格键蓄满撑破释放压力。
   - **G-05 呼吸引导**：支持 4-7-8 舒缓呼吸与 4-4-4-4 方形呼吸模式，附带可选阶段引导音。

5. **iOS 风格悬浮音乐控制器与策展歌单 (`04 / Curated Soundscape`)**
   - 浏览页面时播放器默认收起为右下角 56×56px 悬浮呼吸球，不打扰主阅读流；点击悬浮球或顶栏声音指示器即可展开 iOS 控制中心风格的磨砂玻璃音乐卡片（支持进度条拖拽、循环模式切换、iOS 音量滑块、实时频谱与内联歌单队列）。
   - 内置 5 首 Web Audio API 实时合成的无版权氛围音轨：晚风 (`Lo-fi Dusk`)、雨夜 (`Rain Room`)、深海 (`Abyss`)、星尘 (`Stardust`)、心跳 (`Pulse`)。
   - 访客不可自行导入歌单，全部曲目由管理员通过后台统一维护与发布。

---

## 管理员歌单管理指南 Admin Playlist Management

站点曲目清单托管于 [`public/playlist.json`](public/playlist.json)，访客加载页面时自动拉取。普通访客仅可收听与切换已上架曲目，无法自行上传或导入音频。

### 方式 A：通过管理员控制台管理（推荐）

1. 通过页面页脚右下角 **「管理员入口」**、访问 `?admin=1` / `#admin` 或按快捷键 `Alt + Shift + A` 打开控制台。
2. 输入管理员校验码进入（默认校验码：`exhale-admin`；可通过构建环境变量 `VITE_ADMIN_PASSCODE` 自定义）。
3. 在控制台中支持：
   - 对现有曲目进行排序（`↑`/`↓`）、上下架（`已上架`/`已隐藏`）、编辑标题/标签/简介、实时试听或删除。
   - 上传本地音频文件（MP3 / OGG / M4A / WAV）或添加音频直链 / 仓库路径并实时试听预览。
4. 发布变更至所有访客：
   - **直接同步到 GitHub Pages**：填入拥有 `Contents: Read & Write` 权限的 GitHub Fine-grained PAT（仅保存在当前会话 `sessionStorage` 中），点击 **「上传音频并提交更新」**，系统会自动将本地音频上传至 `public/audio/` 并提交 `public/playlist.json`，触发 GitHub Actions 自动部署。
   - **手动导出提交**：也可点击 **「导出 playlist.json」**，连同音频文件一起提交到仓库的 `public/` 目录。

### 方式 B：直接编辑仓库文件

将音频文件放到 `public/audio/`（例如 `public/audio/midnight.mp3`），并在 `public/playlist.json` 的 `tracks` 数组中追加一项（`kind: "audio"`, `src: "audio/midnight.mp3"`），推送 `main` 分支后 GitHub Actions 会自动更新线上网站。

---

## 技术栈 Tech Stack

- **框架**：React + TypeScript + Vite
- **动效**：Framer Motion + 原生 Canvas 2D + CSS `@property`
- **音频引擎**：Web Audio API（混响卷积、频谱分析、Lookahead 节拍调度、合成器音效）
- **字体**：本地打包 `@fontsource/instrument-serif` 与 `@fontsource/jetbrains-mono` + 中文字体系统回退栈
- **持久化**：`localStorage` + `IndexedDB`（可选对接 Supabase PostgREST）
- **部署**：GitHub Actions 自动构建并发布至 GitHub Pages

---

## 本地运行 Local Development

```bash
npm install
npm run dev
```

构建生产包：

```bash
npm run build
npm run preview
```

---

## 可选：开启共享树洞墙（Supabase）

项目默认完全在本地运行（`localStorage`）。如果你希望部署自己的共享版本并让所有访客看到彼此发布的便签，可以创建一个免费的 [Supabase](https://supabase.com/) 项目：

1. 在 Supabase SQL Editor 中执行以下建表与策略脚本：

```sql
create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  text text not null check (char_length(text) between 2 and 200),
  mood text not null,
  tint text not null default 'mist',
  author text not null,
  hugs integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.notes enable row level security;

create policy "Allow public read"
  on public.notes for select
  to anon
  using (true);

create policy "Allow public insert"
  on public.notes for insert
  to anon
  with check (char_length(text) between 2 and 200);

create or replace function public.hug_note(note_id uuid)
returns void
language sql
security definer
as $$
  update public.notes set hugs = hugs + 1 where id = note_id;
$$;

grant execute on function public.hug_note(uuid) to anon;
```

2. 在本地 `.env`（或在 GitHub Repository Variables/Secrets 中）配置：

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
VITE_ADMIN_PASSCODE=your-custom-passcode
```

---

## 灵感致谢 Credits

- **UI 线框揭晓与工程精密感**：[willdphan/willphan-skills](https://github.com/willdphan/willphan-skills)
- **暗调画廊版式与视觉克制美学**：[inspora.design](https://www.inspora.design/)

---

## 暖心提示 Mental Health Support

你不是一个人。如果你此刻正经历难以承受的情绪低谷：

- **全国统一心理援助热线**：`12356`
- **希望 24 热线**：`400-161-9995`
- 如正处在紧急危险之中，请立即拨打 `110` 或 `120`。
