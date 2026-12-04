import type { MoodId } from './moods';

export interface Note {
  id: string;
  text: string;
  mood: MoodId;
  tint: string;
  author: string;
  createdAt: number;
  hugs: number;
  mine?: boolean;
}

export interface NewNote {
  text: string;
  mood: MoodId;
  tint: string;
  author: string;
}

export interface NotesAdapter {
  list(): Promise<Note[]>;
  add(note: NewNote): Promise<Note>;
  hug(id: string): Promise<void>;
  remove(id: string): Promise<void>;
}

export const TINT_SWATCHES = [
  { id: 'mist', label: '雾灰', color: 'rgba(255, 255, 255, 0.04)' },
  { id: 'cyan', label: '青屿', color: 'rgba(72, 198, 224, 0.09)' },
  { id: 'indigo', label: '靛蓝', color: 'rgba(104, 130, 245, 0.09)' },
  { id: 'amber', label: '暖琥珀', color: 'rgba(242, 180, 92, 0.09)' },
  { id: 'rose', label: '暮红', color: 'rgba(236, 110, 128, 0.09)' },
] as const;

interface SeedEntry {
  text: string;
  mood: MoodId;
  tint: string;
  author: string;
}

const SEED_ENTRIES: SeedEntry[] = [
  {
    text: '加班到十一点半，地铁最后一班正好卡在进站前十秒赶上了。坐在空荡荡的车厢里突然想哭，又好像突然松了一口气。',
    mood: 'tired',
    tint: 'indigo',
    author: '末班车的猫 #0412',
  },
  {
    text: '把那段一直不敢发出去的话写在这里，然后假装已经和解了。各自安好这句话真的好难说出口，但还是希望你平安。',
    mood: 'sad',
    tint: 'cyan',
    author: '听雨的鲸鱼 #1829',
  },
  {
    text: '为什么明明自己已经很认真地准备了，还是被一句话否定掉？今天不想当懂事的大人了，就想在这里狠狠生气五分钟。',
    mood: 'angry',
    tint: 'rose',
    author: '冒火的小行星 #3307',
  },
  {
    text: '窗外开始下雨的时候，把房间里所有大灯都关掉了，只留一盏暖色台灯。突然觉得什么都不做也挺好的。',
    mood: 'calm',
    tint: 'mist',
    author: '安静的银杏叶 #0094',
  },
  {
    text: '距离复试还有十二天，每天翻开书的第一页手心都会出汗。不敢给爸妈打电话，怕声音一抖他们就听出来了。',
    mood: 'anxious',
    tint: 'amber',
    author: '夜航的慢列车 #5510',
  },
  {
    text: '今天下班路上买到了刚出炉的菠萝包，外皮脆得掉渣。生活虽然一地鸡毛，但刚出炉的面包还是救了我一下。',
    mood: 'happy',
    tint: 'amber',
    author: '微亮的气泡水 #2088',
  },
  {
    text: '在这座城市租房第四年，搬过三次家，每次打包的时候都会想：到底什么时候才算真正在这里住下了？',
    mood: 'sad',
    tint: 'indigo',
    author: '漂流的纸飞机 #6143',
  },
  {
    text: '对着电脑改到第十四版方案，甲方最后说“还是用第一版吧”。我现在很想把键盘塞进粉碎机，但明天还得笑着回“好的”。',
    mood: 'angry',
    tint: 'rose',
    author: '失眠的信号灯 #7721',
  },
  {
    text: '今天终于鼓起勇气拒绝了一个让我很不舒服的请求。虽然手在发抖，但挂掉电话那一刻，整个人像被风吹透一样轻。',
    mood: 'happy',
    tint: 'cyan',
    author: '路过的海鸥 #4916',
  },
  {
    text: '心脏跳得好快，明明已经躺上床两个小时了，脑子里还在反复彩排明天早会要讲的每一句话。好想按一下暂停键。',
    mood: 'anxious',
    tint: 'mist',
    author: '慢半拍的月亮 #8402',
  },
  {
    text: '一个人去吃了热腾腾的关东煮，老板多送了我一块白萝卜。有些善意不需要认识彼此，也能让人撑过整个冬天。',
    mood: 'calm',
    tint: 'amber',
    author: '晚风里的灯塔 #1158',
  },
  {
    text: '最近总觉得电充不进去了，睡十个小时醒来还是累，不是身体累，是好像对什么都提不起劲。先允许自己当几天废柴吧。',
    mood: 'tired',
    tint: 'mist',
    author: '躲进云里的猫 #9034',
  },
  {
    text: '翻相册翻到两年前一起去海边拍的照片，风把头发吹得乱七八糟。原来有些遗憾不是放不下，只是偶尔还会觉得可惜。',
    mood: 'sad',
    tint: 'indigo',
    author: '折纸的鲸鱼 #2764',
  },
  {
    text: '面试官问我“你的职业规划是什么”，其实我只想今晚早点回家洗个热水澡，睡到自然醒，不再看手机消息。',
    mood: 'tired',
    tint: 'cyan',
    author: '夜航的萤火虫 #6631',
  },
  {
    text: '很讨厌被拿来和别人比较，好像我每天拼命跑完的路，在别人嘴里永远只是“还不够快”。我也有自己的节奏啊。',
    mood: 'angry',
    tint: 'rose',
    author: '匿名的信号灯 #4209',
  },
  {
    text: '凌晨两点的阳台能看见很远的高架桥，车灯连成一条橘色的河。大家都在赶路，没关系，我也可以慢慢走。',
    mood: 'calm',
    tint: 'amber',
    author: '听雨的灯塔 #5017',
  },
  {
    text: '收到体检报告前一直胡思乱想，今天看到“一切正常”四个字时差点在医院走廊笑出来。健康比什么都重要。',
    mood: 'happy',
    tint: 'cyan',
    author: '微亮的银杏叶 #7380',
  },
  {
    text: '钱包没那么鼓，存款涨得好慢，同龄人好像都在往前冲，只有我还在原地打转。写完这行字，我要去喝杯温水深呼吸。',
    mood: 'anxious',
    tint: 'indigo',
    author: '漂流的慢列车 #3855',
  },
  {
    text: '好久没有和最好的朋友联系了，不是关系不好，只是大家都被各自的日子推着走。点开对话框打了字又删掉，怕打扰。',
    mood: 'sad',
    tint: 'mist',
    author: '安静的纸飞机 #1490',
  },
  {
    text: '今天在气泡纸游戏里一口气捏爆了两百多个泡泡，莫名其妙就觉得刚才那口憋在胸口的气散了一半。',
    mood: 'calm',
    tint: 'cyan',
    author: '路过的气泡水 #8823',
  },
  {
    text: '明明不是我的锅，背了整整一周的黑锅还不能当众争辩。今晚必须吃顿辣的，把这个委屈辣出去。',
    mood: 'angry',
    tint: 'rose',
    author: '失眠的海鸥 #2941',
  },
  {
    text: '阳台上枯了好久的迷迭香今天居然冒出了两点新绿。原来只要还没放弃浇水，很多事情都会偷偷好起来。',
    mood: 'happy',
    tint: 'amber',
    author: '折纸的萤火虫 #6102',
  },
  {
    text: '害怕让期待我的人失望，所以从来不敢说“我不行”。但其实此刻真的好想有人拍拍我的肩膀说：做不到也没关系。',
    mood: 'tired',
    tint: 'indigo',
    author: '躲进云里的鲸鱼 #4750',
  },
  {
    text: '每次手机震动一下心都会咯噔一下，生怕是工作群里又来新需求。真希望周末能有一小时完全失联的自由。',
    mood: 'anxious',
    tint: 'amber',
    author: '夜航的信号灯 #9318',
  },
  {
    text: '把前任寄回来的书全部打包捐掉了，盒子封上胶带的那一声“嘶啦”，比任何告别仪式都痛快。',
    mood: 'calm',
    tint: 'mist',
    author: '晚风里的海鸥 #3567',
  },
  {
    text: '异地恋第三百天，每次在机场安检口回头看，都会提前把眼泪忍住，等坐上座位才敢掉下来。想快点结束这段距离。',
    mood: 'sad',
    tint: 'rose',
    author: '慢半拍的纸飞机 #7044',
  },
  {
    text: '刚刚在楼下便利店遇到一只不怕人的三花猫，蹭着我的裤脚叫了两声。被小动物选中的感觉真是太治愈了。',
    mood: 'happy',
    tint: 'amber',
    author: '微亮的猫 #1926',
  },
  {
    text: '在工位上连续盯了九个小时屏幕，刚刚站起来的时候眼前黑了两秒。不要再拿健康去换那些并不紧急的截止日期了。',
    mood: 'tired',
    tint: 'mist',
    author: '失眠的慢列车 #5289',
  },
  {
    text: '明天要独自去一个完全陌生的城市参加答辩，行李箱收拾好了又打开检查三遍。希望明天的自己比想象中勇敢一点。',
    mood: 'anxious',
    tint: 'cyan',
    author: '路过的小行星 #8147',
  },
  {
    text: '凭什么总是老实干活的人被塞更多杂活，会推诿的人反而轻松拿表扬？写下来不是为了抱怨，只是提醒自己要学会长出刺。',
    mood: 'angry',
    tint: 'rose',
    author: '匿名的灯塔 #6475',
  },
  {
    text: '今天没有看任何短视频，只是戴着耳机听雨声发呆了二十分钟。大脑久违地像刚擦过的玻璃一样透亮。',
    mood: 'calm',
    tint: 'cyan',
    author: '听雨的月亮 #2315',
  },
  {
    text: '突然很想外婆家夏夜的凉席和蒲扇声，长大以后再也没有那样不掺任何算计和焦虑的睡眠了。',
    mood: 'sad',
    tint: 'indigo',
    author: '晚风里的银杏叶 #4683',
  },
  {
    text: '卡在两周的一个 bug 终于被我揪出来了！虽然只是少了一个分号，但此刻感觉自己可以拯救世界。',
    mood: 'happy',
    tint: 'cyan',
    author: '微亮的小行星 #9901',
  },
  {
    text: '对未来的不确定感像雾一样把人围住，看不清十米以外的路。算了，今天先走好眼前的这一步就好。',
    mood: 'anxious',
    tint: 'indigo',
    author: '漂流的萤火虫 #3092',
  },
  {
    text: '不想再在群聊里强行接梗哈哈笑了，摘下社交面具的时候脸颊都在发酸。今晚只想安安静静地当一块石头。',
    mood: 'tired',
    tint: 'mist',
    author: '安静的鲸鱼 #7519',
  },
  {
    text: '给陌生人留一张便签：无论你现在正经历多难熬的夜晚，天亮之前还有这首歌和这盏灯陪着你。呼出一口气吧。',
    mood: 'calm',
    tint: 'amber',
    author: '夜航的灯塔 #0001',
  },
];

export function buildSeedNotes(now = Date.now()): Note[] {
  const threeDaysMs = 3 * 24 * 60 * 60 * 1000;
  return SEED_ENTRIES.map((entry, idx) => {
    const ratio = (idx + 0.35) / SEED_ENTRIES.length;
    const jitter = ((idx * 9301 + 49297) % 233280) / 233280;
    const createdAt = Math.round(now - ratio * threeDaysMs - jitter * 1_800_000);
    const hugs = 3 + ((idx * 37 + Math.round(jitter * 89)) % 118);
    return {
      id: `seed-${String(idx + 1).padStart(2, '0')}`,
      text: entry.text,
      mood: entry.mood,
      tint: entry.tint,
      author: entry.author,
      createdAt,
      hugs,
    };
  });
}
