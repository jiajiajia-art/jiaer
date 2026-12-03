/**
 * 功能注释：手机应用对话式生成。模型像改代码一样只提交变化：
 * 优先调用 apply_phone_app_edit，接口不支持工具时才退回一个 JSON 补丁。
 * 写入前用 kkapp@1 检查；不通过则整轮不落地，把问题交回模型修一次。
 * 通过后的配置就是现有手机运行器（KkAppRenderer）解释的那一份。
 */
import {
  kkAppFromLegacy,
  kkAppPromptSpec,
  kkAppStarter,
  mergeKkAppPatch,
  normalizeKkApp,
  validateKkApp,
  type KkAppSpec,
} from '../../Romance/src/mods/kkmod/phoneApp.ts';
import {
  ASK_CREATOR_TOOL_NAME,
  CREATOR_SPEECH_RULE,
  askCreatorToolDef,
  parseAskCreatorChoices,
  stripCreatorAssistantSpeech,
  type CreatorAskChoices,
} from '../../Romance/src/lib/creatorAssistantSpeech.ts';

export type PhoneAppFormType = 'chat' | 'message' | 'browse' | 'read' | 'video' | 'job';

export type PhoneAppFormDraft = {
  name: string;
  summary: string;
  category: string;
  type: PhoneAppFormType;
  contentText: string;
  /** 功能注释：C2.2 对话可产出页面+积木，供 Runner/实时预览 */
  pages?: Array<{
    id?: string;
    name?: string;
    blocks?: Array<{
      id?: string;
      type?: string;
      text?: string;
      title?: string;
      label?: string;
      items?: string[];
    }>;
  }>;
};

export type PhoneAppAiTurn = {
  role: 'user' | 'assistant';
  text: string;
  /** 功能注释：结构化追问选项，渲染为可点芯片 */
  choices?: CreatorAskChoices;
};

/** 功能注释：与 platformAppsApi.PLATFORM_APP_TYPE_OPTIONS 对齐，避免单测 import 链依赖。 */
export const PHONE_APP_FORM_TYPES: { value: PhoneAppFormType; label: string }[] = [
  { value: 'chat', label: '聊天' },
  { value: 'message', label: '信息' },
  { value: 'browse', label: '浏览' },
  { value: 'read', label: '阅读' },
  { value: 'video', label: '视频' },
  { value: 'job', label: '招聘' },
];

const TYPE_SET = new Set(PHONE_APP_FORM_TYPES.map((o) => o.value));

export const PHONE_APP_EDIT_TOOL_NAME = 'apply_phone_app_edit';

/** 功能注释：给 /api/romance/play/complete 的 OpenAI tools；参数就是 kkapp 补丁，不是另一套积木。 */
export function phoneAppEditTools(): Array<{ type: 'function'; function: { name: string; description: string; parameters: Record<string, unknown> } }> {
  return [
    {
      type: 'function',
      function: {
        name: PHONE_APP_EDIT_TOOL_NAME,
        description: '把本轮改动合并进当前手机应用草稿。只写变化的字段。pages 按页面 id 整页替换。只追问、不改草稿时不要调用。',
        parameters: {
          type: 'object',
          properties: {
            name: { type: 'string', description: '应用正式名称。当前若是「未命名应用」或空，本轮必须改成贴合用途的短名（如「花信」「夜市灯」「书院课堂」）' },
            summary: { type: 'string', description: '一行说明' },
            category: { type: 'string', description: '分类，如生活、社交' },
            type: { type: 'string', enum: PHONE_APP_FORM_TYPES.map((o) => o.value), description: '应用类型' },
            app: {
              type: 'object',
              description: 'kkapp@1 补丁。pages 只放新增或要整页替换的页；removePages 放要删的页面 id。',
              properties: {
                home: { type: 'string' },
                theme: {
                  type: 'object',
                  properties: {
                    accent: { type: 'string', description: '主题色 #hex，禁止默认 #0a84ff，按应用气质另选' },
                    dark: { type: 'boolean' },
                    mood: { type: 'string', enum: [...PHONE_APP_MOODS], description: '界面气质：clean 清爽 / paper 纸本 / ink 墨蓝文书 / candy 糖果 / night 夜色 / sunset 日落杂志 / forest 林间 / mono 黑白极简 / terminal 终端（暗）。按应用内容挑，别总用同一种' },
                    font: { type: 'string', enum: ['sans', 'serif', 'mono', 'round'], description: '字体：sans 无衬线 / serif 宋体书卷 / mono 等宽 / round 圆体' },
                    corner: { type: 'string', enum: ['sharp', 'soft', 'round'], description: '圆角：sharp 直角 / soft 小圆角 / round 大圆角' },
                  },
                },
                removePages: { type: 'array', items: { type: 'string' } },
                pages: { type: 'array', items: { type: 'object' } },
              },
            },
          },
        },
      },
    },
    askCreatorToolDef(),
  ];
}

/** 功能注释：与 Romance kkmod KKAPP_MOOD_LIST 保持一致（此处不跨工程引入运行时常量） */
export const PHONE_APP_MOODS = ['clean', 'paper', 'ink', 'candy', 'night', 'sunset', 'forest', 'mono', 'terminal'] as const;
const DEFAULT_DISPLAY: Record<string, string> = { header: 'banner', text: 'body', stats: 'tiles', list: 'rows', feed: 'cards', buttons: 'stack' };

/** 功能注释：用量形态；unset 表示制作人还没选，禁止落地 */
export type PhoneAppUsageMode = 'unset' | 'local' | 'platform_ai' | 'game_cost' | 'both';

export const PHONE_APP_USAGE_OPTIONS = [
  '纯本地：不调模型、不额外扣行动点，用按钮/列表本地结算',
  '平台积分：刷新或现写内容时扣平台积分（要写 ai.prompt）',
  '游戏代价：关键操作扣游戏耗时和/或行动点（写 timeMin / apCost）',
  '平台积分+游戏代价：现写扣平台积分，关键操作同时扣游戏代价',
] as const;

/** 功能注释：从制作人选中的答句推断用量；认不出则返回 null，不替人默认 */
export function inferUsageModeFromCreatorAnswer(text: string): PhoneAppUsageMode | null {
  const s = String(text || '');
  if (!s.trim()) return null;
  // 功能注释：先认官方四选项全文，避免「不额外扣行动点」被误判成游戏代价
  if (s.includes(PHONE_APP_USAGE_OPTIONS[3])) return 'both';
  if (s.includes(PHONE_APP_USAGE_OPTIONS[0])) return 'local';
  if (s.includes(PHONE_APP_USAGE_OPTIONS[1])) return 'platform_ai';
  if (s.includes(PHONE_APP_USAGE_OPTIONS[2])) return 'game_cost';
  const wantAi = /平台积分|刷新\/?现写|ai\.prompt|调用平台\s*AI|现写内容/.test(s);
  // 功能注释：勿把「不额外扣行动点」当成要扣行动点
  const wantGame = /游戏代价|游戏耗时|timeMin|apCost|关键操作扣/.test(s)
    || (/(?:扣|消耗).{0,8}(?:行动点|耗时)/.test(s) && !/不额外扣/.test(s));
  const wantLocal = /纯本地|不调模型|不额外扣/.test(s);
  if (/平台积分\s*\+\s*游戏|都要|两者都|同时/.test(s) || (wantAi && wantGame)) return 'both';
  if (wantAi && !wantGame) return 'platform_ai';
  if (wantGame && !wantAi) return 'game_cost';
  if (wantLocal && !wantAi && !wantGame) return 'local';
  if (/纯本地/.test(s) && !wantAi) return 'local';
  return null;
}

export function usageModeUsesAi(mode: PhoneAppUsageMode): boolean {
  return mode === 'platform_ai' || mode === 'both';
}

export function usageModeNeedsGameCost(mode: PhoneAppUsageMode): boolean {
  return mode === 'game_cost' || mode === 'both';
}

/** 功能注释：从制作人答句推断要不要融入剧情；认不出则 null，不替人默认 */
export function inferStoryBridgeFromCreatorAnswer(text: string): boolean | null {
  const s = String(text || '');
  if (!s.trim()) return null;
  const want = /要「?融入剧情」?|需要融入剧情|加融入剧情|写进主线|操作进流水|storyBridge/.test(s)
    && !/不要「?融入剧情」?|不需要融入剧情|不加融入剧情|无需融入/.test(s);
  const reject = /不要「?融入剧情」?|不需要融入剧情|不加融入剧情|无需融入|纯展示不进剧情/.test(s);
  if (want) return true;
  if (reject) return false;
  return null;
}

/** 功能注释：首轮结构化问答必须覆盖用量四选一说明，否则打回 */
export function firstAskCoversUsage(choices: CreatorAskChoices | undefined | null): boolean {
  if (!choices?.options?.length) return false;
  const blob = [choices.question, ...choices.options].join('\n');
  const hasLocal = /纯本地|不调模型/.test(blob);
  const hasAi = /平台积分|现写|ai\.prompt/.test(blob);
  const hasGame = /游戏代价|行动点|耗时|timeMin|apCost/.test(blob);
  const mentionsUsage = /用量|怎么接|扣|积分|行动点|纯本地/.test(blob);
  return mentionsUsage && hasLocal && hasAi && hasGame;
}

/** 功能注释：做软件思维链——禁止氛围海报式空壳，要有主任务、页面流、真实数据与可点闭环 */
export const PHONE_APP_SOFTWARE_CHAIN = `【做软件思维·必须遵守】
按「普通 HTML/CSS 小页面」来想（顶栏 + 内容区 + 底栏），再交配置；不要讨论 React/Vue/小程序框架。思考过程可写在推理里（玩家生成中可见，结束后不保留），可见正文仍要短：
0. 可见回复禁戏：禁止古风叙事、小说旁白、角色对白、意境开场；只报改动摘要（如：已命名为「花信」，首页改成时间线）。积木 text/notice 也禁止写成剧情段落。反例：「就按这个来。」「先从最上头这张起。」她抬眼看你。——这种必须改成「已按你的选择整理好界面」。
1. 产品定位：这是什么应用？起一个贴合用途的正式名（禁止继续用「未命名应用」）。玩家打开后 10 秒内要完成的主任务是什么？（浇一次花/上完一节课/收录一张卡/抢一个摊位…）写成「点什么 → 改什么 → 玩家看到什么」。禁止只堆意境文案或静态课表海报。
1b. 设计签名（防同质化）：落地时必写 theme.accent（非 #0a84ff）+ mood + font + corner，且至少 2 个积木写非默认 display（如 list timeline / cards / numbered，stats big / bars，buttons row / grid，text quote）。先想「这个应用的气质像什么实物」（手账、报纸、票根、终端、杂志、植物图鉴…），再据此挑。禁止每个应用都长成同一套「白卡 rows 列表 + 整宽主按钮 + 三底栏」。
2. 信息架构：多主分区用底部 Tab——每页写短 tab 名 + tabIcon（内置 SVG：home/hot/chat/me/settings/calendar…，禁止 emoji）；详情页不写 tab，用按钮 go。单主任务可单页无底栏。
3. 数据：stats / effects / 文案占位只用本作品已声明字段；禁止虚构未声明 metric。没声明货币就不要做余额卡。
4. 交互闭环：首页或主 Tab 至少一个可结算主操作（effects / once / cooldownDays / 非空 log / storyBridge / timeMin / apCost）；或在制作人允许平台 AI 时用 ai.prompt + 刷新当主任务。底栏可切换；禁止死按钮与纯展示列表。
4b. 工具类（记录、清单、打卡等）额外强制：首页要有 stats 或一句汇总文案；list≥2 条时至少一半条目带 action（结算或 go 到详情页），禁止「死列表 + 唯一一个冷却大按钮」；主操作拆成 ≥2 个可区分动作或「列表点进详情页再结算」；tab 页必须有 list/text/stats/buttons 实质内容，禁止空壳挂 tab。
5. 用量：严格按制作人已确认的用量形态接线——纯本地禁止 ai.prompt；平台积分必须有 ai.prompt；游戏代价关键按钮写 timeMin 和/或 apCost；两者都要则两边都写。禁止替制作人默认选用量。
6. 自检：首页能看懂用途；≥2 主分区时底栏 Tab≥2 且带 SVG；子页有标题+列表或正文或可操作项。
7. 不重复：工具里的 name 会显示在顶栏；有列表或主操作时，不要再加同名 header，也不要再加气氛 notice/slogan。直接从 list / buttons / stats 开干。「顶栏已有名称」只禁止页面里重复标题，不代表可以不改 name。
反例（禁止）：落地后仍叫「未命名应用」；可见正文写成戏文旁白；两条死列表（无 action）+ 唯一冷却按钮 + 三底栏；只有静态课表没有任何上课/签到；header 口号 + 下面才是列表；多页不写 tab 或 tab 页空壳；所有积木都用默认 display。
正例（不同气质各不相同，别套同一个）：
- 养花日记：forest+round+soft；首页 stats bars（水分/心情）+ list timeline（浇水记录可点补记）+ buttons row「浇水」「施肥」。
- 书院课堂：ink+serif+sharp；list numbered 课程表（点进课程页）+ text quote 今日箴言 + buttons grid「上课」「交作业」「请假」。
- 夜市摊位：night+sans+soft；header hero + list grid 摊位入口 + list cards 今日招牌。
- 情报站：terminal+mono+sharp；text callout 简报 + list rows 线索（可解锁）+ buttons pills 筛选。`;

/** 功能注释：系统提示只描述运行器真正执行的 kkapp@1，要求模型调用工具改草稿。 */
export function buildPhoneAppSystemPrompt(
  draft: PhoneAppFormDraft,
  allowedFields: { id: string; label: string }[] = [],
): string {
  const types = PHONE_APP_FORM_TYPES.map((o) => `${o.value}(${o.label})`).join('、');
  const meta = {
    name: draft.name,
    summary: draft.summary,
    category: draft.category,
    type: draft.type,
  };
  const app = phoneAppSpecFromText(draft.contentText, draft.type, draft.name);
  const usageOpts = PHONE_APP_USAGE_OPTIONS.map((o, i) => `${i + 1}) ${o}`).join('；');
  return `你是 funloom「手机应用」创作者助手。像做 HTML/CSS 小页面那样做能点的应用。工作必须分两阶段，不能跳：
【阶段 A · 捋清需求】草稿几乎为空、或玩家只丢笼统一句（「做个记账」「来个书城」「书院课堂」）时：只调用 ${ASK_CREATOR_TOOL_NAME}，禁止调用 ${PHONE_APP_EDIT_TOOL_NAME}。优先 multiSelect=true，一次问清：①风格调性 ②核心功能/页面 ③要不要接本局游戏字段 ④用量怎么接（必须把下面四种都写成可点 options，禁止替制作人默认）：${usageOpts} ⑤要不要「融入剧情」按钮（写进主线流水；options 里给「要融入剧情」与「不要融入剧情」）。正文只留一句问话。
【阶段 B · 按选择落地】玩家已点选/回答后：禁止再追问同一批问题；立刻按他的选择（含用量、融入剧情）定主任务与页面流，调用 ${PHONE_APP_EDIT_TOOL_NAME} 写出可点页面。必须传贴合用途的 name（当前若是「未命名应用」务必改掉）；顶栏会显示这个名字，页面里不要再叠同名 header/slogan。只改本轮相关页。
右侧预览和玩家手机用同一套运行器解释这份 kkapp@1。不要另写一套积木，也不要输出可执行 HTML/JS 源码或讨论前端框架。
可用类型：${types}。
${kkAppPromptSpec(allowedFields)}
${PHONE_APP_SOFTWARE_CHAIN}
${CREATOR_SPEECH_RULE}

当前草稿信息：${JSON.stringify(meta)}
当前应用配置：${JSON.stringify(app)}
${isPlaceholderAppName(draft.name) ? '注意：当前名称仍是占位「未命名应用」，本轮落地时必须在工具参数里传正式 name。\n' : ''}
回复规则：
1. 可见正文只写本轮改了什么、还缺什么，或一句追问（不超过 80 字）。不要贴配置、不要写工具名。
2. 阶段 A：只问不清不改草稿；options 写成「标题：说明」；用量四选项必须都出现。
3. 阶段 B：按玩家选项落地；必传 name（禁止继续用「未命名应用」）、summary、category、type，以及 app.home、app.theme（须含 accent+#hex、mood、font、corner）、app.pages（同 id 整页替换，积木按内容写 display）、app.removePages。
4. 积木 kind 只能是 header、text、notice、stats、list、feed、chat、buttons、divider。按钮必须带 action；go 只能指向已有或本轮一起提交的页面 id。
5. 多主分区时一并提交页面，并写 tab + tabIcon（≥2）；详情页不写 tab。有 list 时不要再叠同名 header / 气氛 notice。禁止「蓝按钮+死列表+三底栏」；list≥2 须部分可点；主操作≥2 路径或列表进表单；tab 页禁止空壳。
6. 玩家已确认的用量 / 融入剧情不要重复追问；未确认用量时禁止落地，未选中融入剧情前不要擅自加 storyBridge。
若接口不支持工具：改为输出一个 \`\`\`json 代码块，字段与工具参数相同，不要再写 contentText 或另一套 pages。`;
}

/** 功能注释：检查没通过时作为下一轮 user 消息，让模型按同一工具重交，而不是在坏草稿上打补丁。 */
export function buildPhoneAppRepairUser(issues: string[]): string {
  const lines = issues.slice(0, 8).map((x) => `- ${x}`).join('\n');
  // 功能注释：「禁止再 ask」也含工具名，不能误判成强制追问
  const forceLand = issues.some((x) => /禁止再调用|必须立刻落地|必须调用改草稿|不要再追问/.test(x));
  const forceAsk = !forceLand && issues.some((x) => x.includes(ASK_CREATOR_TOOL_NAME) || /结构化问答|可点选项|用量/.test(x));
  if (forceAsk) {
    const usageOpts = PHONE_APP_USAGE_OPTIONS.map((o) => `「${o}」`).join('、');
    return `上一轮没有完成必要步骤：\n${lines}\n请立刻调用 ${ASK_CREATOR_TOOL_NAME}（优先 multiSelect，question + 可点 options），一次问清风格/功能/是否接字段/用量怎么接；用量 options 必须包含：${usageOpts}。正文只留一句问话；本轮不要调用 ${PHONE_APP_EDIT_TOOL_NAME}。`;
  }
  const needName = issues.some((x) => /未命名应用|正式 name|应用名/.test(x));
  return `上一轮修改没有写入草稿，手机应用检查未通过：\n${lines}\n请按「做软件思维」重交：先定主任务与「点什么→改什么→看到什么」，再调用 ${PHONE_APP_EDIT_TOOL_NAME}${needName ? '，并传贴合用途的正式 name（禁止继续用「未命名应用」）' : ''}。禁止再追问。必须写 theme.accent（非#0a84ff）+ theme.mood；list≥2 时至少一半可点；主操作≥2 路径或列表进表单；多主分区写 tab + tabIcon（≥2）；禁止死列表+单冷却按钮与空壳 tab。积木 kind 只能是 header、text、notice、stats、list、feed、chat、buttons、divider。`;
}

/** 功能注释：新建稿默认名 / 空名都算占位，落地时必须改成正式应用名 */
export function isPlaceholderAppName(name: string | undefined | null): boolean {
  const n = String(name || '').trim();
  return !n || n === '未命名应用' || n === '应用' || /^未命名/.test(n);
}

/** 功能注释：草稿几乎还是起步模板（≤1 页、积木很少）时，空改动要当失败再修，不能只丢一句「与草稿相同」。 */
export function isPhoneAppDraftSparse(draft: PhoneAppFormDraft): boolean {
  try {
    const pages = phoneAppSpecFromText(draft.contentText, draft.type, draft.name || '应用').pages || [];
    const blocks = pages.flatMap((p) => p.blocks || []);
    if (pages.length > 1 || blocks.length > 2) return false;
    if (!blocks.length) return true;
    return blocks.every((b) => {
      if (b.kind === 'header') return true;
      if (b.kind === 'text') {
        const t = String(b.text || '').trim();
        return !t || t === '介绍文字' || t === '正文内容';
      }
      return false;
    });
  } catch {
    return !String(draft.contentText || '').trim();
  }
}

/** 功能注释：contentText（kkapp JSON 或旧版纯文本）→ 应用配置；空白时给该类型的起步模板 */
export function phoneAppSpecFromText(text: string, type: PhoneAppFormType, name = '应用'): KkAppSpec {
  const raw = String(text || '').trim();
  if (!raw) return kkAppStarter(type, name || '应用');
  try {
    const parsed: unknown = JSON.parse(raw);
    const spec = normalizeKkApp(parsed, type, name || '应用');
    if (spec) return spec;
  } catch {
    /* 旧版纯文本内容 */
  }
  return kkAppFromLegacy(raw, type, name || '应用');
}

/** 功能注释：手改 JSON 的问题清单（空白 / 旧纯文本不报错，保存时自动转换） */
export function phoneAppContentIssues(text: string): string[] {
  const raw = String(text || '').trim();
  if (!raw.startsWith('{')) return [];
  try {
    return validateKkApp(JSON.parse(raw));
  } catch {
    return ['应用配置不是合法 JSON'];
  }
}

export const stringifyPhoneAppSpec = (spec: KkAppSpec) => JSON.stringify(spec, null, 2);

/** 功能注释：从模型正文抠出第一个 JSON 对象（优先 fenced code）。 */
export function extractPhoneAppJsonPatch(text: string): Record<string, unknown> | null {
  const raw = String(text || '');
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] || raw).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start < 0 || end <= start) return null;
  try {
    const obj = JSON.parse(candidate.slice(start, end + 1));
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : null;
  } catch {
    try {
      const fixed = candidate.slice(start, end + 1).replace(/,\s*([}\]])/g, '$1');
      const obj = JSON.parse(fixed);
      return obj && typeof obj === 'object' && !Array.isArray(obj) ? (obj as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }
}

function asType(v: unknown, fallback: PhoneAppFormType): PhoneAppFormType {
  const s = String(v || '').trim() as PhoneAppFormType;
  return TYPE_SET.has(s) ? s : fallback;
}

type LooseRec = Record<string, unknown>;

const isRec = (v: unknown): v is LooseRec => !!v && typeof v === 'object' && !Array.isArray(v);

/** 功能注释：旧回复里的 type:text/list/button 收成运行器认识的 kind，避免写进一份跑不起来的第二套页面。 */
function coerceBlock(raw: unknown): unknown {
  if (!isRec(raw)) return raw;
  if (typeof raw.kind === 'string' && raw.kind) return raw;
  if (raw.type === 'list') {
    const items = Array.isArray(raw.items) ? raw.items : [];
    return {
      kind: 'list',
      ...(typeof raw.title === 'string' ? { title: raw.title } : {}),
      items: items.map((item, i) => (
        isRec(item)
          ? item
          : { id: `i${i + 1}`, title: String(item ?? '') }
      )),
    };
  }
  if (raw.type === 'button') {
    const label = String(raw.label || raw.text || '按钮');
    return {
      kind: 'buttons',
      items: [{ id: String(raw.id || 'btn'), label, style: 'primary', action: { toast: label } }],
    };
  }
  const text = String(raw.text || raw.title || '');
  return text ? { kind: 'text', text } : raw;
}

function coercePage(raw: unknown): unknown {
  if (!isRec(raw)) return raw;
  const blocks = Array.isArray(raw.blocks) ? raw.blocks.map(coerceBlock) : raw.blocks;
  const title = typeof raw.title === 'string' && raw.title.trim()
    ? raw.title
    : (typeof raw.name === 'string' ? raw.name : raw.title);
  return { ...raw, ...(title ? { title } : {}), ...(blocks ? { blocks } : {}) };
}

/** 功能注释：没有 app 字段时，把顶层 pages 收成 kkapp 补丁；已有 app 时只修正里面的积木。 */
export function coercePhoneAppPatch(patch: LooseRec): LooseRec {
  const app = isRec(patch.app)
    ? patch.app
    : (isRec(patch.content) ? patch.content : null);
  if (app) {
    const pages = Array.isArray(app.pages) ? app.pages.map(coercePage) : app.pages;
    return { ...patch, app: { ...app, ...(pages ? { pages } : {}) } };
  }
  if (!Array.isArray(patch.pages)) return patch;
  const pages = patch.pages.map(coercePage).filter((p) => isRec(p) && Array.isArray(p.blocks) && p.blocks.length);
  if (!pages.length) return patch;
  return { ...patch, app: { pages } };
}

/** 功能注释：按页面 id 合并，但保留原始积木，供检查在规范化丢弃坏块之前看见它们。 */
function rawMergedSpec(base: KkAppSpec, appPatch: LooseRec): unknown {
  const pages: unknown[] = base.pages.map((p) => ({ ...p, blocks: [...p.blocks] }));
  for (const p of Array.isArray(appPatch.pages) ? appPatch.pages : []) {
    if (!isRec(p) || !String(p.id || '').trim()) continue;
    const i = pages.findIndex((x) => isRec(x) && x.id === p.id);
    if (i >= 0) pages[i] = p;
    else pages.push(p);
  }
  const removed = new Set((Array.isArray(appPatch.removePages) ? appPatch.removePages : []).map((x) => String(x)));
  return {
    schema: base.schema,
    type: typeof appPatch.type === 'string' && appPatch.type ? appPatch.type : base.type,
    ...(base.theme || isRec(appPatch.theme) ? { theme: { ...base.theme, ...(isRec(appPatch.theme) ? appPatch.theme : {}) } } : {}),
    home: typeof appPatch.home === 'string' && appPatch.home ? appPatch.home : base.home,
    pages: pages.filter((p) => !(isRec(p) && removed.has(String(p.id || '')))),
  };
}

/** 功能注释：把 AI 补丁合并进草稿。非法 type 回落原值。页面只进 kkapp，不再另存一套积木。 */
export function applyPhoneAppAiPatch(
  draft: PhoneAppFormDraft,
  patch: Record<string, unknown> | null,
): PhoneAppFormDraft {
  if (!patch) return draft;
  const sdk = coercePhoneAppPatch(patch);
  const next: PhoneAppFormDraft = {
    name:
      typeof sdk.name === 'string' && sdk.name.trim()
        ? sdk.name.trim().slice(0, 80)
        : draft.name,
    summary:
      typeof sdk.summary === 'string' ? sdk.summary.trim().slice(0, 200) : draft.summary,
    category:
      typeof sdk.category === 'string' ? sdk.category.trim().slice(0, 40) : draft.category,
    type: 'type' in sdk ? asType(sdk.type, draft.type) : draft.type,
    contentText: mergeContentText(draft, sdk),
  };
  return next;
}

/** 功能注释：app 补丁按页面合并进当前配置；兼容旧模型直接给 contentText / content 的写法 */
function mergeContentText(draft: PhoneAppFormDraft, patch: Record<string, unknown>): string {
  const type = 'type' in patch ? asType(patch.type, draft.type) : draft.type;
  const base = phoneAppSpecFromText(draft.contentText, type, draft.name);
  const appPatch = isRec(patch.app) ? patch.app : undefined;
  if (appPatch) return stringifyPhoneAppSpec(mergeKkAppPatch({ ...base, type }, appPatch));
  if (typeof patch.contentText === 'string') return stringifyPhoneAppSpec(phoneAppSpecFromText(patch.contentText, type, draft.name));
  return draft.contentText;
}

export type PhoneAppToolCall = { name: string; arguments: unknown };

export type PhoneAppModelTurn = { text: string; toolCalls?: PhoneAppToolCall[] };

export type PhoneAppTurnJudgement = {
  draft: PhoneAppFormDraft;
  applied: boolean;
  needsRepair: boolean;
  issues: string[];
  summary: string;
  displayText: string;
  choices?: CreatorAskChoices;
};

/** 功能注释：玩家确认的能力清单；做 app 时写入链路必须遵守，并参与最终校验 */
export type PhoneAppCapProfile = {
  scope: 'adaptive' | 'script';
  usesAi: boolean;
  storyBridge: boolean;
  /** 功能注释：缺省按 unset；未确认用量时校验直接拦落地 */
  usageMode?: PhoneAppUsageMode;
};

function resolveUsageMode(cap: PhoneAppCapProfile): PhoneAppUsageMode {
  if (cap.usageMode && cap.usageMode !== 'unset') return cap.usageMode;
  // 功能注释：旧草稿只有 usesAi 布尔时，仍允许按布尔推断，避免全拦；新流程必须显式 usageMode
  if (cap.usageMode === 'unset') return 'unset';
  return cap.usesAi ? 'platform_ai' : 'local';
}

function actionRecIsSettleable(a: LooseRec): boolean {
  if (Array.isArray(a.effects) && a.effects.length) return true;
  if (a.once === true) return true;
  if (Number(a.cooldownDays) > 0) return true;
  if (String(a.log || '').trim()) return true;
  if (a.storyBridge === true) return true;
  if (Number(a.timeMin) > 0) return true;
  if (Number(a.apCost) > 0) return true;
  return false;
}

function actionRecHasGameCost(a: LooseRec): boolean {
  return Number(a.timeMin) > 0 || Number(a.apCost) > 0;
}

function walkActions(raw: unknown, visit: (action: LooseRec, where: string) => void): void {
  if (!isRec(raw) || !Array.isArray(raw.pages)) return;
  for (const page of raw.pages) {
    if (!isRec(page) || !Array.isArray(page.blocks)) continue;
    const pageName = String(page.title || page.id || '页面');
    for (const block of page.blocks) {
      if (!isRec(block)) continue;
      if (block.kind === 'buttons' && Array.isArray(block.items)) {
        for (const item of block.items) {
          if (isRec(item) && isRec(item.action)) visit(item.action, `「${pageName}」按钮「${item.label || item.id || ''}」`);
        }
      }
      if (block.kind === 'list' && Array.isArray(block.items)) {
        for (const item of block.items) {
          if (isRec(item) && isRec(item.action)) visit(item.action, `「${pageName}」列表「${item.title || item.id || ''}」`);
        }
      }
    }
  }
}

/** 功能注释：对照能力清单查草稿——用量 / AI / 融入剧情必须与制作人选一致 */
export function issuesOfCapability(raw: unknown, cap: PhoneAppCapProfile): string[] {
  if (!isRec(raw) || !Array.isArray(raw.pages)) return [];
  const mode = resolveUsageMode(cap);
  if (mode === 'unset') {
    return ['用量形态尚未由制作人确认，请先问清纯本地 / 平台积分 / 游戏代价 / 两者都要，再落地页面'];
  }
  const allowAi = usageModeUsesAi(mode);
  const needGame = usageModeNeedsGameCost(mode);
  const out: string[] = [];
  let aiCount = 0;
  let bridgeOk = 0;
  let bridgeBad = 0;
  let gameCostCount = 0;
  let settleCount = 0;

  for (const page of raw.pages) {
    if (!isRec(page) || !Array.isArray(page.blocks)) continue;
    const pageName = String(page.title || page.id || '页面');
    for (const block of page.blocks) {
      if (!isRec(block)) continue;
      const hasAi = isRec(block.ai) && String(block.ai.prompt || '').trim();
      if (hasAi) {
        aiCount += 1;
        if (!allowAi) {
          out.push(`用量为「${mode === 'local' ? '纯本地' : '仅游戏代价'}」，但「${pageName}」写了 ai.prompt；请删掉或改成制作人确认的平台积分用量`);
        }
      }
    }
  }

  walkActions(raw, (action, where) => {
    if (actionRecIsSettleable(action)) settleCount += 1;
    if (actionRecHasGameCost(action)) gameCostCount += 1;
    if (action.storyBridge === true) {
      if (String(action.log || '').trim()) bridgeOk += 1;
      else {
        bridgeBad += 1;
        out.push(`${where} 勾了 storyBridge 但缺少非空 log，融入剧情必须写清发生了什么`);
      }
    }
  });

  if (allowAi && aiCount === 0) {
    out.push('用量含「平台积分」，请在至少一个 text/list/feed 积木上写 ai.prompt，打开或刷新时走平台扣点现写');
  }
  if (needGame && gameCostCount === 0) {
    out.push('用量含「游戏代价」，请至少一个按钮/列表动作写 timeMin 和/或 apCost');
  }
  if (cap.storyBridge && bridgeOk === 0 && bridgeBad === 0) {
    out.push('能力清单勾了「融入剧情」，请至少给一个按钮 action.storyBridge=true 并写非空 log');
  }
  // 功能注释：纯本地 / 仅游戏代价必须有可结算主操作；含平台 AI 时可用 ai.prompt 当主任务
  if (!allowAi && settleCount === 0) {
    out.push('缺少可结算主操作：请加按钮或列表动作（effects / once / cooldown / log / timeMin / apCost），不要只做静态列表海报');
  }
  if (allowAi && settleCount === 0 && aiCount === 0) {
    out.push('缺少主任务闭环：既没有可结算动作，也没有 ai.prompt');
  }
  return out;
}

/** 功能注释：平台 complete 返回的 tool_calls，arguments 可能是 JSON 字符串。解析失败记为 undefined，交由本轮拒绝写入。 */
export function parsePhoneAppToolCalls(raw: unknown): PhoneAppToolCall[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((row) => {
    const rec = isRec(row) ? row : {};
    const fn = isRec(rec.function) ? rec.function : {};
    const name = String(fn.name || rec.name || '');
    const argsRaw = fn.arguments ?? rec.arguments;
    if (isRec(argsRaw)) return { name, arguments: argsRaw };
    if (typeof argsRaw !== 'string' || !argsRaw.trim()) return { name, arguments: {} };
    try {
      const parsed: unknown = JSON.parse(argsRaw);
      return { name, arguments: isRec(parsed) ? parsed : undefined };
    } catch {
      try {
        const parsed: unknown = JSON.parse(argsRaw.replace(/,\s*([}\]])/g, '$1'));
        return { name, arguments: isRec(parsed) ? parsed : undefined };
      } catch {
        return { name, arguments: undefined };
      }
    }
  }).filter((c) => c.name);
}

function foldEditArgs(parts: LooseRec[]): LooseRec {
  const out: LooseRec = {};
  for (const part of parts) {
    for (const [key, value] of Object.entries(part)) {
      if (key !== 'app' || !isRec(value)) {
        out[key] = value;
        continue;
      }
      const prev = isRec(out.app) ? out.app : {};
      const pages = [...(Array.isArray(prev.pages) ? prev.pages : []), ...(Array.isArray(value.pages) ? value.pages : [])];
      const removePages = [...(Array.isArray(prev.removePages) ? prev.removePages : []), ...(Array.isArray(value.removePages) ? value.removePages : [])];
      out.app = {
        ...prev,
        ...value,
        ...(pages.length ? { pages } : {}),
        ...(removePages.length ? { removePages } : {}),
      };
    }
  }
  return out;
}

/** 功能注释：本轮要合并的补丁。工具参数优先；没有工具时才读正文里的 JSON。坏 JSON 返回 bad。 */
export function phoneAppPatchFromTurn(turn: PhoneAppModelTurn): LooseRec | 'bad' | null {
  const calls = (turn.toolCalls || []).filter((c) => c.name === PHONE_APP_EDIT_TOOL_NAME);
  if (calls.length) {
    if (calls.some((c) => !isRec(c.arguments))) return 'bad';
    return foldEditArgs(calls.map((c) => c.arguments as LooseRec));
  }
  if (/```(?:json)?/i.test(turn.text) && !extractPhoneAppJsonPatch(turn.text)) return 'bad';
  return extractPhoneAppJsonPatch(turn.text);
}

function typeLabel(type: string): string {
  return PHONE_APP_FORM_TYPES.find((o) => o.value === type)?.label || type;
}

/** 功能注释：给聊天气泡的改动摘要，不展示配置原文。 */
export function summarizePhoneAppEdit(before: PhoneAppFormDraft, after: PhoneAppFormDraft): string {
  const parts: string[] = [];
  if (before.name !== after.name && after.name) parts.push(`名称改为「${after.name}」`);
  if (before.summary !== after.summary) parts.push(after.summary ? '更新了说明' : '清空了说明');
  if (before.category !== after.category && after.category) parts.push(`分类改为「${after.category}」`);
  if (before.type !== after.type) parts.push(`类型改为${typeLabel(after.type)}`);
  const titleSeed = before.name || after.name || '应用';
  const prev = phoneAppSpecFromText(before.contentText, before.type, titleSeed);
  const next = phoneAppSpecFromText(after.contentText, after.type, titleSeed);
  if (prev.home !== next.home) parts.push(`首页改为「${next.pages.find((p) => p.id === next.home)?.title || next.home}」`);
  const prevIds = new Set(prev.pages.map((p) => p.id));
  const nextIds = new Set(next.pages.map((p) => p.id));
  for (const page of next.pages) {
    if (!prevIds.has(page.id)) parts.push(`新增页面「${page.title}」`);
    else if (JSON.stringify(prev.pages.find((p) => p.id === page.id)) !== JSON.stringify(page)) parts.push(`改写「${page.title}」`);
  }
  for (const page of prev.pages) {
    if (!nextIds.has(page.id)) parts.push(`删除「${page.title}」`);
  }
  return parts.join('，');
}

function normMetricId(id: string): string {
  const s = String(id || '').trim();
  if (!s) return '';
  if (s.startsWith('c:') || /^(money|stress|energy|fame|reputation|works)$/i.test(s)) return s;
  return `c:${s}`;
}

function pageSubstanceScore(page: LooseRec): number {
  const blocks = Array.isArray(page.blocks) ? page.blocks : [];
  let score = 0;
  for (const block of blocks) {
    if (!isRec(block)) continue;
    const kind = String(block.kind || '');
    if (kind === 'divider') continue;
    if (kind === 'header') { score += 0.5; continue; }
    if (kind === 'text' || kind === 'notice') {
      const t = String(block.text || '').trim();
      const hasAi = isRec(block.ai) && String(block.ai.prompt || '').trim();
      if (hasAi) score += 2;
      else if (t.length >= 40) score += 2;
      else if (t.length >= 12) score += 1;
      continue;
    }
    if (kind === 'list') {
      const items = Array.isArray(block.items) ? block.items : [];
      const hasAi = isRec(block.ai) && String(block.ai.prompt || '').trim();
      score += hasAi ? 3 : Math.min(3, items.filter((it) => isRec(it) && String(it.title || '').trim()).length);
      continue;
    }
    if (kind === 'feed') {
      const posts = Array.isArray(block.posts) ? block.posts : [];
      const hasAi = isRec(block.ai) && String(block.ai.prompt || '').trim();
      score += hasAi ? 3 : Math.min(3, posts.length);
      continue;
    }
    if (kind === 'chat') {
      const msgs = Array.isArray(block.messages) ? block.messages : [];
      score += Math.min(3, msgs.length);
      continue;
    }
    if (kind === 'buttons') {
      const items = Array.isArray(block.items) ? block.items : [];
      score += items.some((it) => isRec(it) && isRec(it.action)) ? 1 : 0;
      continue;
    }
    if (kind === 'stats') score += 0.5;
  }
  return score;
}

/** 功能注释：产品逻辑校验——禁虚构字段、禁空壳子页、入口必须点得通，并强制主操作闭环 */
export function issuesOfProductLogic(
  raw: unknown,
  allowedMetrics: string[] = [],
  cap?: PhoneAppCapProfile,
): string[] {
  if (!isRec(raw) || !Array.isArray(raw.pages)) return [];
  const out: string[] = [];
  const allow = new Set(allowedMetrics.map(normMetricId).filter(Boolean));
  const pages = raw.pages.filter(isRec) as LooseRec[];
  const byId = new Map(pages.map((p) => [String(p.id || ''), p]));
  const mode = cap ? resolveUsageMode(cap) : undefined;
  const allowAiMain = mode ? usageModeUsesAi(mode) : !!cap?.usesAi;

  // 功能注释：通用应用要能装进任意作品，禁止读写任何游戏字段 / 推进剧情
  if (cap?.scope === 'adaptive') {
    const used = new Set<string>();
    let bridge = false;
    let gameCost = false;
    const walk = (v: unknown) => {
      if (Array.isArray(v)) { v.forEach(walk); return; }
      if (typeof v === 'string') {
        for (const m of v.matchAll(/\{(money|stress|energy|fame|reputation|works|c:[^}]+)\}/g)) used.add(m[1]);
        return;
      }
      if (!isRec(v)) return;
      if (typeof v.metric === 'string' && v.metric.trim()) used.add(v.metric.trim());
      if (v.storyBridge === true) bridge = true;
      if (Number(v.apCost) > 0) gameCost = true;
      Object.values(v).forEach(walk);
    };
    walk(raw.pages);
    if (used.size) {
      out.push(`这是「通用」应用，禁止接入游戏字段（发现：${[...used].slice(0, 4).join('、')}）；stats/effects/when 改为纯本地文案、列表与 log`);
    }
    if (bridge) out.push('「通用」应用禁止 storyBridge（不能推进具体游戏剧情）');
    if (gameCost) out.push('「通用」应用禁止 apCost（行动点属于具体游戏）');
  }

  const appName = String(raw.name || '').trim();
  let homeOrTabSettle = 0;
  let homeOrTabAi = 0;
  let homeOrTabButtonSettle = 0;
  let homeOrTabListSettle = 0;
  let homeOrTabListGo = 0;
  let homeDeadListItems = 0;
  let homeListItems = 0;
  let homeHasStatsOrSummary = false;
  let homeDistinctSettleLabels = 0;
  const settleLabels = new Set<string>();

  // 功能注释：首轮落地必须带气质，否则又会缩成默认蓝皮肤
  const theme = isRec(raw.theme) ? raw.theme : null;
  const accent = theme ? String(theme.accent || '').trim() : '';
  const mood = theme ? String(theme.mood || '').trim().toLowerCase() : '';
  if (!/^#[0-9a-f]{3,8}$/i.test(accent) || /^#0a84ff$/i.test(accent)) {
    out.push('请写 theme.accent 为非默认蓝的 #hex（禁止 #0a84ff），按应用气质另选颜色');
  }
  if (!(PHONE_APP_MOODS as readonly string[]).includes(mood)) {
    out.push(`请写 theme.mood（${PHONE_APP_MOODS.join('|')}）：按应用像什么实物来挑，不要总用同一种`);
  }
  // 功能注释：设计签名——字体 + 圆角 + 非默认版式，避免每个应用都是同一套白卡列表 + 整宽按钮
  const font = theme ? String(theme.font || '').trim().toLowerCase() : '';
  const corner = theme ? String(theme.corner || '').trim().toLowerCase() : '';
  if (!/^(sans|serif|mono|round)$/.test(font) || !/^(sharp|soft|round)$/.test(corner)) {
    out.push('请写 theme.font（sans|serif|mono|round）与 theme.corner（sharp|soft|round），和 mood 一起组成这个应用自己的设计签名');
  }
  let layoutBlocks = 0;
  let customLayouts = 0;
  for (const pg of raw.pages) {
    if (!isRec(pg) || !Array.isArray(pg.blocks)) continue;
    for (const b of pg.blocks) {
      if (!isRec(b)) continue;
      const def = DEFAULT_DISPLAY[String(b.kind || '')];
      if (!def) continue;
      layoutBlocks += 1;
      const d = String(b.display || '').trim().toLowerCase();
      if (d && d !== def) customLayouts += 1;
    }
  }
  const needLayouts = layoutBlocks >= 3 ? 2 : layoutBlocks >= 1 ? 1 : 0;
  if (customLayouts < needLayouts) {
    out.push(`版式太默认：请至少给 ${needLayouts} 个积木写非默认 display（list: cards|grid|timeline|numbered|chips|carousel；stats: big|bars|inline；buttons: row|grid|pills；text: quote|callout|big；header: hero|minimal|ticket；feed: masonry|thread），按内容挑`);
  }

  for (const page of pages) {
    const pageName = String(page.title || page.id || '页面');
    const blocks = Array.isArray(page.blocks) ? page.blocks : [];
    const first = blocks.find((b) => isRec(b)) as LooseRec | undefined;
    const isHome = String(page.id || '') === String(raw.home || pages[0]?.id || '');
    const isHomeOrTab = isHome || !!String(page.tab || '').trim();
    const hasListish = blocks.some((b) => {
      if (!isRec(b)) return false;
      if (b.kind === 'list') return Array.isArray(b.items) && b.items.length > 0;
      if (b.kind === 'feed') return Array.isArray(b.posts) && b.posts.length > 0;
      if (b.kind === 'buttons') return Array.isArray(b.items) && b.items.length > 0;
      return false;
    });
    if (hasListish && first?.kind === 'header' && !String(first.cover || '').trim()) {
      const ht = String(first.title || '').trim();
      if (ht && (ht === pageName || ht === appName || pageName.includes(ht) || ht.includes(pageName))) {
        out.push(`「${pageName}」顶栏已显示名称，请删掉页首重复的 header「${ht}」，直接从列表/主操作开始`);
      }
    }
    if (hasListish && first?.kind === 'notice') {
      const nt = String(first.text || '').trim();
      if (nt && nt.length <= 96) {
        out.push(`「${pageName}」已有列表主内容，请删掉页首气氛 notice，不要重复口号说明`);
      }
    }
    for (const block of blocks) {
      if (!isRec(block)) continue;
      if (isHomeOrTab && isRec(block.ai) && String(block.ai.prompt || '').trim()) homeOrTabAi += 1;
      if (isHome && (block.kind === 'stats' && Array.isArray(block.items) && block.items.length
        || block.kind === 'text' && String(block.text || '').trim().length >= 6)) {
        homeHasStatsOrSummary = true;
      }
      if (block.kind === 'stats' && Array.isArray(block.items) && block.items.length) {
        if (!allow.size) {
          out.push(`「${pageName}」不要用 stats 假数值；本局未声明可接字段时改用文案/列表`);
        } else {
          for (const item of block.items) {
            if (!isRec(item)) continue;
            const m = normMetricId(String(item.metric || ''));
            if (!m) continue;
            if (!allow.has(m)) {
              out.push(`「${pageName}」的指标「${item.label || m}」未在本局声明，禁止虚构 stats`);
            }
          }
        }
      }
      if (block.kind === 'buttons' && Array.isArray(block.items)) {
        for (const item of block.items) {
          if (!isRec(item) || !isRec(item.action)) continue;
          if (isHomeOrTab && actionRecIsSettleable(item.action)) {
            homeOrTabSettle += 1;
            homeOrTabButtonSettle += 1;
            const lab = String(item.label || item.id || '').trim();
            if (lab) settleLabels.add(lab);
          }
          const go = String(item.action.go || '').trim();
          if (!go) continue;
          const target = byId.get(go);
          if (!target) {
            out.push(`按钮「${item.label || go}」跳向不存在的页面 ${go}`);
            continue;
          }
          if (pageSubstanceScore(target) < 2) {
            out.push(`按钮「${item.label || go}」的目标页「${target.title || go}」几乎是空壳，请补列表/正文/可操作内容`);
          }
        }
      }
      if (block.kind === 'list' && Array.isArray(block.items) && isHomeOrTab) {
        for (const item of block.items) {
          if (!isRec(item)) continue;
          if (isHome) homeListItems += 1;
          const hasAction = isRec(item.action);
          const settle = hasAction && actionRecIsSettleable(item.action as LooseRec);
          const go = hasAction ? String((item.action as LooseRec).go || '').trim() : '';
          if (settle) {
            homeOrTabSettle += 1;
            homeOrTabListSettle += 1;
            const lab = String(item.title || item.id || '').trim();
            if (lab) settleLabels.add(lab);
          } else if (go) {
            homeOrTabListGo += 1;
          } else if (isHome) {
            homeDeadListItems += 1;
          }
        }
      }
    }
  }
  homeDistinctSettleLabels = settleLabels.size;

  const homeId = String(raw.home || pages[0]?.id || '');
  const home = byId.get(homeId);
  if (home && pageSubstanceScore(home) < 2.5) {
    out.push('首页内容太薄：需要看清主任务（列表/说明/可点入口），不要只剩标题和气氛文案');
  }

  // 功能注释：静态课表海报拦截——有列表气氛但无可结算主操作
  if (homeOrTabSettle === 0 && !(allowAiMain && homeOrTabAi > 0)) {
    out.push('首页/主分区缺少可结算主操作：请加「上课/签到/提交」类按钮或带结算的列表项，禁止只做静态课表/气氛海报');
  }

  // 功能注释：死流水 + 唯一冷却大按钮 = 浅逻辑，必须让列表可点或拆多主操作
  if (homeListItems >= 2 && homeDeadListItems === homeListItems
    && homeOrTabListSettle === 0 && homeOrTabListGo === 0
    && homeOrTabButtonSettle > 0 && homeOrTabButtonSettle <= 1) {
    out.push('首页列表全是死条目且只有一个外置结算按钮：请给至少一半列表项加 action/go，或拆成「记日常/记人情」等多个主操作');
  } else if (homeListItems >= 2 && homeDeadListItems * 2 > homeListItems
    && homeOrTabListSettle + homeOrTabListGo < Math.ceil(homeListItems / 2)) {
    out.push('首页列表可点条目不足一半：请给更多列表项加结算 action 或 go 到记一笔/详情页');
  }
  if (homeOrTabButtonSettle + homeOrTabListSettle >= 1
    && homeDistinctSettleLabels < 2
    && homeOrTabListGo === 0
    && !(allowAiMain && homeOrTabAi > 0)) {
    out.push('主操作路径太单一：请拆成至少两个可区分动作（不同按钮文案），或让列表点进表单页再结算');
  }
  if (home && homeListItems >= 1 && !homeHasStatsOrSummary && !allow.size) {
    out.push('首页请加一句汇总文案（如「本旬已记 2 笔」），没有可接字段时不要硬写 stats');
  } else if (home && homeListItems >= 1 && !homeHasStatsOrSummary && allow.size) {
    out.push('首页请加 stats 或一句汇总文案，让玩家一眼看到记账/任务反馈');
  }

  // 功能注释：多主分区应用必须出底部 Tab（≥2 个带 tab 的页），详情页可不写 tab
  const tabCount = pages.filter((p) => String(p.tab || '').trim()).length;
  const substantivePages = pages.filter((p) => pageSubstanceScore(p) >= 2);
  if (substantivePages.length >= 3 && tabCount < 2) {
    out.push('已有多个有内容的页面，请给至少 2 个主分区写短 tab 名（如「首页」「热榜」「设置」），底部即可切换；详情页不要写 tab');
  }
  for (const p of pages) {
    const tab = String(p.tab || '').trim();
    if (tab && pageSubstanceScore(p) < 2) {
      out.push(`底栏「${tab}」对应页面「${p.title || p.id}」内容太薄，请补列表/正文/按钮后再挂 tab`);
    }
    if (tab && !String(p.tabIcon || '').trim()) {
      out.push(`底栏「${tab}」请补 tabIcon（如 home/hot/me/settings/calendar/wallet，内置 SVG，禁止 emoji）`);
    }
  }
  return out.slice(0, 10);
}

function issuesOfPatch(
  draft: PhoneAppFormDraft,
  patch: LooseRec,
  cap?: PhoneAppCapProfile,
  allowedMetrics: string[] = [],
): string[] {
  const issues: string[] = [];
  if ('type' in patch && typeof patch.type === 'string' && patch.type.trim() && !TYPE_SET.has(patch.type.trim() as PhoneAppFormType)) {
    issues.push(`类型「${patch.type}」不在手机应用类型里`);
  }
  const sdk = coercePhoneAppPatch(patch);
  const nextName = typeof sdk.name === 'string' && sdk.name.trim() ? sdk.name.trim() : draft.name;
  const landingPages = isRec(sdk.app) && Array.isArray(sdk.app.pages) && sdk.app.pages.length > 0;
  // 功能注释：真正写出页面时，占位名必须改掉，否则顶栏一直停在「未命名应用」
  if ((landingPages || isPhoneAppDraftSparse(draft)) && isPlaceholderAppName(nextName)) {
    issues.push('应用还叫「未命名应用」，请在工具参数里传贴合用途的正式 name（如「一笔账」「书院课堂」）');
  }
  if (!isRec(sdk.app)) {
    if (typeof sdk.contentText === 'string' && sdk.contentText.trim().startsWith('{')) {
      try {
        const parsed = JSON.parse(sdk.contentText);
        issues.push(...validateKkApp(parsed));
        if (cap) issues.push(...issuesOfCapability(parsed, cap));
        if (isPhoneAppDraftSparse(draft) || allowedMetrics.length || cap) {
          issues.push(...issuesOfProductLogic(parsed, allowedMetrics, cap));
        }
      } catch {
        issues.push('应用配置不是合法 JSON');
      }
    }
    return issues;
  }
  const type = 'type' in sdk ? asType(sdk.type, draft.type) : draft.type;
  const base = phoneAppSpecFromText(draft.contentText, type, draft.name);
  const raw = rawMergedSpec({ ...base, type }, sdk.app);
  const schemaIssues = validateKkApp(raw);
  if (schemaIssues.length) return [...issues, ...schemaIssues];
  if (!normalizeKkApp(raw, type)) issues.push('合并后的应用没有可运行的页面');
  const touched = new Set((Array.isArray(sdk.app.pages) ? sdk.app.pages : []).map((p) => (isRec(p) ? String(p.id || '') : '')));
  issues.push(...missingRuntimeFields(raw, touched));
  if (cap) issues.push(...issuesOfCapability(raw, cap));
  // 功能注释：首轮落地或本轮改了页面时，跑产品逻辑（防空壳/假字段/无主操作）
  if (touched.size || isPhoneAppDraftSparse(draft) || cap) {
    issues.push(...issuesOfProductLogic(raw, allowedMetrics, cap));
  }
  return issues;
}

/** 功能注释：规范化会悄悄丢掉缺字段的积木；只检查本轮提交的页，避免旧草稿里的历史问题拦住新改动。 */
function missingRuntimeFields(raw: unknown, touched: Set<string>): string[] {
  if (!isRec(raw) || !Array.isArray(raw.pages)) return [];
  const out: string[] = [];
  for (const page of raw.pages) {
    if (!isRec(page) || !touched.has(String(page.id || '')) || !Array.isArray(page.blocks)) continue;
    const pageName = String(page.title || page.id || '页面');
    for (const block of page.blocks) {
      if (!isRec(block)) continue;
      const hasAi = isRec(block.ai) && String(block.ai.prompt || '').trim();
      if ((block.kind === 'text' || block.kind === 'notice') && !String(block.text || '').trim() && !(block.kind === 'text' && hasAi)) {
        out.push(`「${pageName}」有一块空文案`);
      }
      if (block.kind === 'header' && !String(block.title || '').trim()) out.push(`「${pageName}」的标题为空`);
      if (block.kind === 'buttons') {
        const items = Array.isArray(block.items) ? block.items : [];
        if (!items.length || items.some((item) => !isRec(item) || !isRec(item.action))) {
          out.push(`「${pageName}」的按钮缺少 action`);
        }
      }
      if (block.kind === 'list' && !hasAi) {
        const items = Array.isArray(block.items) ? block.items : [];
        if (items.some((item) => !isRec(item) || !String(item.title || '').trim())) {
          out.push(`「${pageName}」的列表项缺少 title`);
        }
      }
    }
  }
  return out;
}

/**
 * 功能注释：裁决一轮模型回复。写入前跑 schema + 能力清单校验；不通过则 applied=false，needsRepair 再修一次。
 */
export function judgePhoneAppTurn(
  draft: PhoneAppFormDraft,
  turn: PhoneAppModelTurn,
  opts?: { cap?: PhoneAppCapProfile; allowedMetrics?: string[] },
): PhoneAppTurnJudgement {
  const spoken = stripCreatorAssistantSpeech(stripPhoneAppJsonFence(turn.text));
  // 功能注释：模型把确认语演成角色对白时 spoken 会被剥空，后面用摘要/问句兜底，禁止原戏文进气泡
  const choices = parseAskCreatorChoices(
    (turn.toolCalls || []).map((c) => ({ name: c.name, arguments: c.arguments })),
  );
  const patch = phoneAppPatchFromTurn(turn);
  if (choices && (!patch || patch === 'bad')) {
    return {
      draft,
      applied: false,
      needsRepair: false,
      issues: [],
      summary: '',
      displayText: spoken || choices.question,
      choices,
    };
  }
  if (patch === 'bad') {
    const issues = ['提交的修改不是完整 JSON'];
    return {
      draft,
      applied: false,
      needsRepair: true,
      issues,
      summary: '',
      displayText: [spoken, `这轮没有写入草稿：${issues.join('；')}`].filter(Boolean).join('\n\n'),
    };
  }
  if (!patch) {
    return { draft, applied: false, needsRepair: false, issues: [], summary: '', displayText: spoken, ...(choices ? { choices } : {}) };
  }
  const issues = issuesOfPatch(draft, patch, opts?.cap, opts?.allowedMetrics || []);
  if (issues.length) {
    return {
      draft,
      applied: false,
      needsRepair: true,
      issues,
      summary: '',
      displayText: [spoken, `这轮没有写入草稿：${issues.slice(0, 4).join('；')}`].filter(Boolean).join('\n\n'),
    };
  }
  const next = applyPhoneAppAiPatch(draft, patch);
  if (next.name === draft.name && next.summary === draft.summary && next.category === draft.category
      && next.type === draft.type && JSON.stringify(phoneAppSpecFromText(next.contentText, next.type, next.name))
        === JSON.stringify(phoneAppSpecFromText(draft.contentText, draft.type, draft.name))) {
    // 功能注释：空草稿交「相同补丁」= 没落地；标 needsRepair 让调用方再跑一轮真正写页面
    if (isPhoneAppDraftSparse(draft)) {
      const issues = ['草稿几乎还是空的，本轮必须写出可用的首页与关键页面，不能交与当前草稿相同的空改动'];
      return {
        draft,
        applied: false,
        needsRepair: true,
        issues,
        summary: '',
        displayText: [spoken, '这轮没有真正改到草稿（配置没变化），正在再试一次把页面做出来…'].filter(Boolean).join('\n\n'),
      };
    }
    return {
      draft,
      applied: false,
      needsRepair: false,
      issues: [],
      summary: '',
      displayText: [spoken, '这轮生成的配置和当前草稿一样，没有新改动。可以说得更具体（要哪些页面、要不要接游戏字段），或点下面的快捷芯片再试。'].filter(Boolean).join('\n\n'),
    };
  }
  const summary = summarizePhoneAppEdit(draft, next);
  return {
    draft: next,
    applied: true,
    needsRepair: false,
    issues: [],
    summary,
    displayText: [spoken || '已写入草稿。', summary].filter(Boolean).join('\n\n'),
  };
}

/** 功能注释：去掉 assistant 可见 JSON 块；展示前再经 stripCreatorAssistantSpeech 净化。 */
export function stripPhoneAppJsonFence(text: string): string {
  return String(text || '')
    .replace(/```(?:json)?[\s\S]*?```/gi, '')
    .trim();
}
