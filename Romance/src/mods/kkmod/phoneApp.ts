/**
 * 手机应用 SDK（kkapp@1）：用配置描述一个可交互的手机应用，不写代码。
 * 零依赖：平台创作页（主工程）与手机运行时（Romance）共用这一份规范。
 *
 * 结构：应用 = 若干页面；页面 = 自上而下的组件块；按钮 / 列表项可挂「动作」。
 * 动作只能：跳页、按条件结算效果（属性 / 本作品已声明指标 / 关系 / 规则变量）、弹提示、记一笔手机动态。
 * 属性引用沿用属性 SDK：条件与效果的 metric 写 "c:<属性id>"，或本作品声明过的引擎指标（如 money/stress，未声明则不可用）。
 * 禁止脚本、网络请求、跨作品读写；所有结算都走引擎的效果结算，受属性上下限约束。
 */

export const KKAPP_SCHEMA = "kkapp@1";
export const KKAPP_TYPES = ["chat", "message", "browse", "read", "video", "job"] as const;
export type KkAppType = (typeof KKAPP_TYPES)[number];

export type KkAppCond =
  | { metric: string; op: "gte" | "lte"; value: number }
  | { flag: string; op: "gte" | "lte"; value: number }
  | { rel: string; op: "gte" | "lte"; value: number };

export type KkAppEffect =
  | { metric: string; delta: number }
  | { flag: string; delta: number; set?: boolean }
  | { rel: string; delta: number };

/** 功能注释：平台 AI 现写——list/feed/text 可挂 prompt，局内刷新时走平台线路生成。 */
export type KkAppAi = { prompt: string };

export type KkAppAction = {
  /** 跳到某页 */
  go?: string;
  /** 结算效果（按顺序） */
  effects?: KkAppEffect[];
  /** 满足才可执行；不满足时按钮置灰并显示 lockedHint */
  when?: KkAppCond[];
  lockedHint?: string;
  /** 执行后的提示 */
  toast?: string;
  /** 整局只能执行一次 */
  once?: boolean;
  /** 冷却天数（游戏内天） */
  cooldownDays?: number;
  /** 写进手机动态 / 剧情日志的一句话（AI 可读） */
  log?: string;
  /** 融入主线剧情：执行时把 log 写进动态，并标记为剧情桥 */
  storyBridge?: boolean;
  /** 功能注释：执行时推进游戏时钟的分钟数；未写则用运行时默认短耗时 */
  timeMin?: number;
  /** 功能注释：执行时扣除的行动点；>0 时不足则拦截，不结算效果 */
  apCost?: number;
};

export type KkAppItem = { id: string; title: string; subtitle?: string; meta?: string; image?: string; badge?: string; action?: KkAppAction; when?: KkAppCond[] };
export type KkAppPost = { id: string; author: string; avatar?: string; text: string; image?: string; time?: string; likes?: number };
export type KkAppMessage = { from: "me" | "them"; text: string; time?: string };
export type KkAppButton = { id: string; label: string; style?: "primary" | "plain"; action: KkAppAction };

/** 功能注释：积木版式（display）——同一种积木换不同排版，拉开应用之间的长相；缺省=第一项 */
export const KKAPP_DISPLAYS = {
  header: ["banner", "hero", "minimal", "ticket"],
  text: ["body", "quote", "callout", "big"],
  stats: ["tiles", "big", "bars", "inline"],
  list: ["rows", "cards", "grid", "timeline", "numbered", "chips", "carousel"],
  feed: ["cards", "masonry", "thread"],
  buttons: ["stack", "row", "grid", "pills"],
} as const;
export type KkHeaderDisplay = (typeof KKAPP_DISPLAYS.header)[number];
export type KkTextDisplay = (typeof KKAPP_DISPLAYS.text)[number];
export type KkStatsDisplay = (typeof KKAPP_DISPLAYS.stats)[number];
export type KkListDisplay = (typeof KKAPP_DISPLAYS.list)[number];
export type KkFeedDisplay = (typeof KKAPP_DISPLAYS.feed)[number];
export type KkButtonsDisplay = (typeof KKAPP_DISPLAYS.buttons)[number];

export type KkAppBlock =
  | { kind: "header"; title: string; subtitle?: string; cover?: string; display?: KkHeaderDisplay }
  | { kind: "text"; text: string; when?: KkAppCond[]; ai?: KkAppAi; display?: KkTextDisplay }
  | { kind: "notice"; text: string; tone?: "info" | "warn" | "good"; when?: KkAppCond[] }
  | { kind: "stats"; items: { label: string; metric: string }[]; display?: KkStatsDisplay }
  | { kind: "list"; title?: string; items: KkAppItem[]; ai?: KkAppAi; display?: KkListDisplay }
  | { kind: "feed"; posts: KkAppPost[]; ai?: KkAppAi; display?: KkFeedDisplay }
  | { kind: "chat"; contact: string; avatar?: string; messages: KkAppMessage[] }
  | { kind: "buttons"; items: KkAppButton[]; display?: KkButtonsDisplay }
  | { kind: "divider" };

export type KkAppPage = { id: string; title: string; tab?: string; tabIcon?: string; blocks: KkAppBlock[] };
/** 功能注释：mood 拉开同应用气质，避免每次都是蓝按钮+书脊列表 */
export const KKAPP_MOOD_LIST = ["clean", "paper", "ink", "candy", "night", "sunset", "forest", "mono", "terminal"] as const;
export type KkAppMood = (typeof KKAPP_MOOD_LIST)[number];
export const KKAPP_FONTS = ["sans", "serif", "mono", "round"] as const;
export type KkAppFont = (typeof KKAPP_FONTS)[number];
export const KKAPP_CORNERS = ["sharp", "soft", "round"] as const;
export type KkAppCorner = (typeof KKAPP_CORNERS)[number];
export type KkAppTheme = { accent?: string; dark?: boolean; mood?: KkAppMood; font?: KkAppFont; corner?: KkAppCorner };
export type KkAppSpec = { schema: typeof KKAPP_SCHEMA; type: KkAppType; theme?: KkAppTheme; home: string; pages: KkAppPage[] };

export const KKAPP_BLOCK_KINDS = ["header", "text", "notice", "stats", "list", "feed", "chat", "buttons", "divider"] as const;

type Rec = Record<string, unknown>;
const isRec = (v: unknown): v is Rec => !!v && typeof v === "object" && !Array.isArray(v);
const str = (v: unknown, fb = "") => (typeof v === "string" ? v : typeof v === "number" ? String(v) : fb);
const KKAPP_MOODS = new Set<string>(KKAPP_MOOD_LIST);
const normMood = (v: unknown): KkAppMood | undefined => {
  const m = str(v).trim().toLowerCase();
  return KKAPP_MOODS.has(m as KkAppMood) ? (m as KkAppMood) : undefined;
};
const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined => {
  const s = str(v).trim().toLowerCase();
  return (list as readonly string[]).includes(s) ? (s as T) : undefined;
};
/** 功能注释：display 合法才保留；缺省 / 非法都不写，渲染走默认版式 */
const disp = <K extends keyof typeof KKAPP_DISPLAYS>(kind: K, v: unknown) => {
  const d = pick(KKAPP_DISPLAYS[kind] as readonly string[], v);
  return d ? { display: d as (typeof KKAPP_DISPLAYS)[K][number] } : {};
};
const num = (v: unknown, fb = 0) => (typeof v === "number" && Number.isFinite(v) ? v : fb);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const op = (v: unknown): "gte" | "lte" => (v === "lte" ? "lte" : "gte");
const slug = (v: unknown, fb: string) => {
  const s = str(v).trim();
  return s || fb;
};

export const isKkApp = (content: unknown): content is KkAppSpec => isRec(content) && content.schema === KKAPP_SCHEMA;

function normCond(raw: unknown): KkAppCond | null {
  if (!isRec(raw)) return null;
  const value = num(raw.value);
  if (typeof raw.metric === "string" && raw.metric) return { metric: raw.metric, op: op(raw.op), value };
  if (typeof raw.flag === "string" && raw.flag) return { flag: raw.flag, op: op(raw.op), value };
  if (typeof raw.rel === "string" && raw.rel) return { rel: raw.rel, op: op(raw.op), value };
  return null;
}
const normConds = (v: unknown) => arr(v).map(normCond).filter((x): x is KkAppCond => !!x);

function normEffect(raw: unknown): KkAppEffect | null {
  if (!isRec(raw)) return null;
  const delta = num(raw.delta);
  if (typeof raw.metric === "string" && raw.metric) return { metric: raw.metric, delta };
  if (typeof raw.flag === "string" && raw.flag) return { flag: raw.flag, delta, ...(raw.set === true ? { set: true } : {}) };
  if (typeof raw.rel === "string" && raw.rel) return { rel: raw.rel, delta };
  return null;
}

function normAi(raw: unknown): KkAppAi | undefined {
  if (!isRec(raw)) return undefined;
  const prompt = str(raw.prompt).trim();
  return prompt ? { prompt } : undefined;
}

function normAction(raw: unknown): KkAppAction | undefined {
  if (!isRec(raw)) return undefined;
  const a: KkAppAction = {};
  if (str(raw.go)) a.go = str(raw.go);
  const effects = arr(raw.effects).map(normEffect).filter((x): x is KkAppEffect => !!x);
  if (effects.length) a.effects = effects;
  const when = normConds(raw.when);
  if (when.length) a.when = when;
  if (str(raw.lockedHint)) a.lockedHint = str(raw.lockedHint);
  if (str(raw.toast)) a.toast = str(raw.toast);
  if (raw.once === true) a.once = true;
  if (num(raw.cooldownDays) > 0) a.cooldownDays = Math.round(num(raw.cooldownDays));
  if (str(raw.log)) a.log = str(raw.log);
  if (raw.storyBridge === true) a.storyBridge = true;
  if (num(raw.timeMin) > 0) a.timeMin = Math.min(240, Math.round(num(raw.timeMin)));
  if (num(raw.apCost) > 0) a.apCost = Math.min(99, Math.round(num(raw.apCost)));
  return Object.keys(a).length ? a : undefined;
}

function normBlock(raw: unknown, i: number): KkAppBlock | null {
  if (!isRec(raw)) return null;
  const when = normConds(raw.when);
  const w = when.length ? { when } : {};
  const ai = normAi(raw.ai);
  const aiPart = ai ? { ai } : {};
  switch (raw.kind) {
    case "header": return { kind: "header", title: str(raw.title), ...(str(raw.subtitle) ? { subtitle: str(raw.subtitle) } : {}), ...(str(raw.cover) ? { cover: str(raw.cover) } : {}), ...disp("header", raw.display) };
    case "text": {
      const text = str(raw.text);
      if (!text && !ai) return null;
      return { kind: "text", text: text || "（打开或刷新后由平台 AI 生成）", ...w, ...aiPart, ...disp("text", raw.display) };
    }
    case "notice": return str(raw.text) ? { kind: "notice", text: str(raw.text), tone: raw.tone === "warn" || raw.tone === "good" ? raw.tone : "info", ...w } : null;
    case "stats": return { kind: "stats", items: arr(raw.items).filter(isRec).map((x) => ({ label: str(x.label), metric: str(x.metric) })).filter((x) => x.label && x.metric), ...disp("stats", raw.display) };
    case "list": {
      const items = arr(raw.items).filter(isRec).map((x, j) => {
        const action = normAction(x.action);
        const iw = normConds(x.when);
        return {
          id: slug(x.id, `item${j + 1}`), title: str(x.title),
          ...(str(x.subtitle) ? { subtitle: str(x.subtitle) } : {}), ...(str(x.meta) ? { meta: str(x.meta) } : {}),
          ...(str(x.image) ? { image: str(x.image) } : {}), ...(str(x.badge) ? { badge: str(x.badge) } : {}),
          ...(action ? { action } : {}), ...(iw.length ? { when: iw } : {}),
        };
      }).filter((x) => x.title);
      if (!items.length && !ai) return { kind: "list", ...(str(raw.title) ? { title: str(raw.title) } : {}), items: [], ...disp("list", raw.display) };
      return { kind: "list", ...(str(raw.title) ? { title: str(raw.title) } : {}), items, ...aiPart, ...disp("list", raw.display) };
    }
    case "feed": {
      const posts = arr(raw.posts).filter(isRec).map((x, j) => ({
        id: slug(x.id, `post${j + 1}`), author: str(x.author, "匿名"), text: str(x.text),
        ...(str(x.avatar) ? { avatar: str(x.avatar) } : {}), ...(str(x.image) ? { image: str(x.image) } : {}),
        ...(str(x.time) ? { time: str(x.time) } : {}), ...(typeof x.likes === "number" ? { likes: x.likes } : {}),
      })).filter((x) => x.text);
      if (!posts.length && !ai) return { kind: "feed", posts: [], ...disp("feed", raw.display) };
      return { kind: "feed", posts, ...aiPart, ...disp("feed", raw.display) };
    }
    case "chat": return { kind: "chat", contact: str(raw.contact, "对方"), ...(str(raw.avatar) ? { avatar: str(raw.avatar) } : {}),
      messages: arr(raw.messages).filter(isRec).map((x) => ({ from: x.from === "me" ? "me" as const : "them" as const, text: str(x.text), ...(str(x.time) ? { time: str(x.time) } : {}) })).filter((x) => x.text) };
    case "buttons": {
      const items: KkAppButton[] = [];
      arr(raw.items).filter(isRec).forEach((x, j) => {
        const action = normAction(x.action);
        if (action) items.push({ id: slug(x.id, `btn${j + 1}`), label: str(x.label, "确定"), style: x.style === "plain" ? "plain" : "primary", action });
      });
      return { kind: "buttons", items, ...disp("buttons", raw.display) };
    }
    case "divider": return { kind: "divider" };
    default: void i; return null;
  }
}

/** 规范化：脏数据尽量修成可渲染的应用；完全不可用返回 null */
export function normalizeKkApp(raw: unknown, fallbackType: KkAppType = "browse", appName = ""): KkAppSpec | null {
  if (!isRec(raw)) return null;
  const type = (KKAPP_TYPES as readonly string[]).includes(str(raw.type)) ? (raw.type as KkAppType) : fallbackType;
  const brand = appName || str(raw.name);
  const pages = arr(raw.pages).filter(isRec).map((p, i) => {
    const title = str(p.title, `页面${i + 1}`);
    const blocks = stripRedundantPageChrome(
      arr(p.blocks).map(normBlock).filter((b): b is KkAppBlock => !!b),
      title,
      brand,
    );
    return {
      id: slug(p.id, `page${i + 1}`),
      title,
      ...(str(p.tab) ? { tab: str(p.tab) } : {}),
      // 功能注释：底栏 SVG 键名（home/hot/me/settings…）；有 tab 时优先保留，渲染端也会按短名兜底
      ...(str(p.tabIcon) ? { tabIcon: str(p.tabIcon).toLowerCase() } : {}),
      blocks,
    };
  });
  if (!pages.length) return null;
  const home = pages.some((p) => p.id === raw.home) ? str(raw.home) : pages[0].id;
  const mood = isRec(raw.theme) ? normMood(raw.theme.mood) : undefined;
  const font = isRec(raw.theme) ? pick(KKAPP_FONTS, raw.theme.font) : undefined;
  const corner = isRec(raw.theme) ? pick(KKAPP_CORNERS, raw.theme.corner) : undefined;
  const theme = isRec(raw.theme) ? {
    ...(/^#[0-9a-f]{3,8}$/i.test(str(raw.theme.accent)) ? { accent: str(raw.theme.accent) } : {}),
    ...(raw.theme.dark === true || mood === "night" || mood === "terminal" ? { dark: true } : {}),
    ...(mood ? { mood } : {}),
    ...(font ? { font } : {}),
    ...(corner ? { corner } : {}),
  } : undefined;
  return { schema: KKAPP_SCHEMA, type, ...(theme && Object.keys(theme).length ? { theme } : {}), home, pages };
}

/** 校验：给创作者看的问题清单（规范化前的原始数据） */
export function validateKkApp(raw: unknown): string[] {
  const errs: string[] = [];
  if (!isRec(raw)) return ["应用内容须为对象"];
  const pages = arr(raw.pages);
  if (!pages.length) errs.push("至少需要一个页面（pages）");
  const ids = new Set<string>();
  pages.forEach((p, i) => {
    if (!isRec(p)) { errs.push(`pages[${i}] 不是对象`); return; }
    const id = str(p.id);
    if (!id) errs.push(`第 ${i + 1} 页缺少 id`);
    else if (ids.has(id)) errs.push(`页面 id「${id}」重复`);
    ids.add(id);
    arr(p.blocks).forEach((b, j) => {
      if (!isRec(b) || !(KKAPP_BLOCK_KINDS as readonly string[]).includes(str(b.kind))) errs.push(`页面「${id || i + 1}」第 ${j + 1} 块类型不支持：${isRec(b) ? str(b.kind) : "?"}`);
    });
  });
  if (raw.home !== undefined && !ids.has(str(raw.home))) errs.push(`首页「${str(raw.home)}」不存在`);
  for (const go of collectKkAppGoTargets(raw)) if (!ids.has(go)) errs.push(`跳转目标页「${go}」不存在`);
  return errs;
}

/** 所有 go 跳转目标（校验用） */
export function collectKkAppGoTargets(raw: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (!isRec(v)) return;
    if (typeof v.go === "string" && v.go) out.add(v.go);
    for (const x of Object.values(v)) walk(x);
  };
  walk(raw);
  return [...out];
}

/** 所有被引用的 metric（属性检查用） */
export function collectKkAppMetrics(raw: unknown): string[] {
  const out = new Set<string>();
  const walk = (v: unknown) => {
    if (Array.isArray(v)) { v.forEach(walk); return; }
    if (typeof v === "string") {
      for (const m of v.matchAll(/\{(money|stress|energy|fame|reputation|works|c:[^}]+)\}/g)) out.add(m[1]);
      return;
    }
    if (!isRec(v)) return;
    if (typeof v.metric === "string" && v.metric) out.add(v.metric);
    for (const x of Object.values(v)) walk(x);
  };
  walk(raw);
  return [...out];
}

/** 功能注释：顶栏已有页面名；去掉重复应用名 header，以及列表前的气氛 slogan notice */
export function stripRedundantPageChrome(blocks: KkAppBlock[], pageTitle: string, appName = ""): KkAppBlock[] {
  const titleOf = (s: string) => s.trim().replace(/\s+/g, "");
  const sameTitle = (a: string, b: string) => {
    const x = titleOf(a);
    const y = titleOf(b);
    return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
  };
  const hasMain = (list: KkAppBlock[]) =>
    list.some((b) =>
      (b.kind === "list" && b.items.length > 0)
      || (b.kind === "feed" && b.posts.length > 0)
      || (b.kind === "chat" && b.messages.length > 0)
      || (b.kind === "buttons" && b.items.length > 0)
      || (b.kind === "stats" && b.items.length > 0),
    );

  let out = blocks.slice();
  if (!hasMain(out)) return out;

  const head = out[0];
  if (head?.kind === "header" && !head.cover) {
    const ht = head.title || "";
    if (sameTitle(ht, pageTitle) || (appName && sameTitle(ht, appName))) {
      out = out.slice(1);
    }
  }

  const lead = out[0];
  if ((lead?.kind === "notice" || lead?.kind === "text") && hasMain(out.slice(1))) {
    const text = String(lead.text || "").trim();
    const decorative = text.length > 0 && text.length <= 96 && !lead.ai;
    if (decorative) out = out.slice(1);
  }
  return out;
}

/** 各类型的起步模板（空白但可直接渲染；禁止默认塞「应用名 header + 介绍文字」） */
export function kkAppStarter(type: KkAppType, name = "新应用"): KkAppSpec {
  const page = (blocks: KkAppBlock[]): KkAppSpec => ({ schema: KKAPP_SCHEMA, type, home: "home", pages: [{ id: "home", title: name, blocks }] });
  switch (type) {
    case "chat": return page([{ kind: "chat", contact: "联系人", messages: [{ from: "them", text: "在吗？" }] }]);
    case "message": return page([{ kind: "list", title: "消息", items: [{ id: "m1", title: "系统通知", subtitle: "欢迎使用" }] }]);
    case "read": return page([{ kind: "text", text: "正文内容" }]);
    case "video": return page([{ kind: "feed", posts: [{ id: "v1", author: name, text: "第一条视频" }] }]);
    case "job": return page([{ kind: "list", title: "职位", items: [{ id: "j1", title: "职位名称", subtitle: "要求", meta: "报酬" }] }]);
    default: return page([]);
  }
}

/** 旧版纯文本内容 → kkapp（兼容：文字放进阅读页） */
export function kkAppFromLegacy(content: unknown, type: KkAppType = "browse", name = "应用"): KkAppSpec {
  if (isKkApp(content)) return normalizeKkApp(content, type) ?? kkAppStarter(type, name);
  const text = typeof content === "string" ? content : isRec(content) && typeof content.text === "string" ? content.text : "";
  return { schema: KKAPP_SCHEMA, type, home: "home", pages: [{ id: "home", title: name, blocks: text ? [{ kind: "text", text }] : [] }] };
}

/**
 * 对话补丁合并：pages 按 id 合并（同 id 整页替换），removePages 删除页；其余字段覆盖。
 * 这样 AI 每轮只需输出改动的页面。
 */
export function mergeKkAppPatch(base: KkAppSpec, patch: unknown): KkAppSpec {
  if (!isRec(patch)) return base;
  const pages = [...base.pages];
  for (const p of arr(patch.pages)) {
    if (!isRec(p) || !str(p.id)) continue;
    const i = pages.findIndex((x) => x.id === p.id);
    if (i >= 0) pages[i] = { ...pages[i], ...(p as object) } as KkAppPage; else pages.push(p as unknown as KkAppPage);
  }
  const removed = new Set(arr(patch.removePages).map((x) => str(x)));
  const merged = {
    ...base, ...(isRec(patch.theme) ? { theme: { ...base.theme, ...patch.theme } } : {}),
    ...(str(patch.type) ? { type: patch.type } : {}), ...(str(patch.home) ? { home: patch.home } : {}),
    pages: pages.filter((p) => !removed.has(p.id)),
  };
  return normalizeKkApp(merged, base.type) ?? base;
}

/** 给 AI 的应用规范说明；attrs 为本作品已声明指标（id 可为 money 或 c:xxx）。 */
export function kkAppPromptSpec(attrs: { id: string; label: string }[] = []): string {
  const attrLine = attrs.length
    ? attrs.map((a) => {
        const id = String(a.id || "").trim();
        const metric = id.startsWith("c:") || /^(money|stress|energy|fame|reputation|works)$/i.test(id)
          ? id
          : `c:${id}`;
        return `"${metric}"(${a.label || metric})`;
      }).join("、")
    : "（仅限本作品已声明的指标；禁止默认使用 money/stress 等）";
  return `【手机应用规范 kkapp@1】按普通 HTML/CSS 小页面来做：顶栏标题、中间内容区、多主分区用底部 Tab（Tab 必须带内置 SVG 图标）。用配置描述页面，不要讨论 React/Vue/小程序框架，不要输出可执行脚本。
结构：{"schema":"kkapp@1","type":"chat|message|browse|read|video|job","theme":{"accent":"#hex","dark":false,"mood":"${KKAPP_MOOD_LIST.join("|")}","font":"${KKAPP_FONTS.join("|")}","corner":"${KKAPP_CORNERS.join("|")}"},"home":"首页id","pages":[{"id","title","tab"?:"底栏短名","tabIcon"?:"home|hot|me|settings|list|chat|mail|book|calendar|clock|wallet|shop|search|video|music|chart|grid|compass|heart|star|folder|edit|pin|phone","blocks":[...]}]}
视觉差异（强制，防同质化）——每个应用要有自己的「设计签名」：
  - theme 必写 accent（禁止 #0a84ff）+ mood + font + corner。mood：clean 清爽工具 / paper 纸本手账 / ink 墨蓝文书 / candy 糖果社交 / night 夜色 / sunset 日落杂志 / forest 林间自然 / mono 黑白极简 / terminal 终端情报（暗）。font：sans 无衬线 / serif 宋体书卷 / mono 等宽 / round 圆体可爱。corner：sharp 直角 / soft 小圆角 / round 大圆角。
  - 积木写 display 换版式，至少 2 个积木用非默认版式：header: banner|hero|minimal|ticket；text: body|quote|callout|big；stats: tiles|big|bars|inline；list: rows|cards|grid|timeline|numbered|chips|carousel；feed: cards|masonry|thread；buttons: stack|row|grid|pills。
  - 版式要服务内容：时间流/日记→list timeline；排行/课程顺序→numbered；商品/衣橱/图鉴→cards 或 carousel；分类入口→grid 或 chips；单一核心数→stats big；进度→stats bars；语录/箴言→text quote；多个并列动作→buttons row/grid；筛选→buttons pills。
  - 禁止每次都做成同一套「白卡 rows 列表 + 渐变书脊缩略图 + 整宽主按钮 stack + 三底栏」。不同应用之间要明显长得不一样：换版式组合、换页面结构（单页 / 双 tab / 详情页）、换主交互（列表点选 / 按钮组 / 对话 / 动态墙）。
  - 列表项写差异化 subtitle/meta/badge；能配 image 更好；不要所有条目只换标题。
设计签名示例（只是方向，不要照抄同一个）：
  - 记账手账：paper+serif+soft；stats big + list timeline + buttons row。
  - 粉丝墙：candy+round+round；feed masonry + buttons pills。
  - 书院课堂：ink+serif+sharp；list numbered + text quote + buttons grid。
  - 夜市地图：night+sans+soft；list grid + header hero。
  - 情报站：terminal+mono+sharp；text callout + list rows + buttons stack。
  - 衣橱 / 图鉴：sunset+round+round；list carousel + list cards。
  - 养花日记：forest+round+soft；stats bars + list timeline。
  - 极简待办：mono+sans+sharp；header minimal + list chips + buttons row。
可玩逻辑（强制，防浅逻辑）：
  - 首页要有可读反馈：优先 stats（仅限已声明 metric），否则一句汇总 text（如「今天已打卡 2 次」）。
  - list 有 ≥2 条时：至少一半条目必须带 action（可结算，或 go 到详情页）。禁止「死列表只能看 + 页底唯一冷却大按钮」。
  - 主操作 ≥2 个可区分路径（两个 buttons，或「列表点进详情页再结算」）。课堂例：上课 / 交作业；花园例：浇水 / 施肥；图鉴例：收录 / 赠送。
  - 带 tab 的「往来/我的/设置」页必须有 list、text、stats 或 buttons 实质内容，禁止空壳挂 tab。
底栏 Tab：页面写了 "tab":"短名" 就会出现在底部标签栏；有 tab 的页必须同时写 "tabIcon"（上列英文键之一 → 内置 SVG，禁止 emoji/图片 URL）。≥2 个主分区（如首页/热帖/我的、记账/统计/设置）时必须给这些页都写 tab + tabIcon（2～5 个）；详情/表单结果页不要写 tab，用按钮 go 进入。单主任务应用可以只有 1 页、不写 tab。
禁止重复顶栏：运行器顶栏已经显示页面 title / 应用名。有 list/feed/buttons 等主内容时，禁止再在页首用 header 重复应用名或页面名，也禁止再塞气氛 slogan / notice（如「纸感…」「先挑一类…」）。header 只留给封面大图或与顶栏明显不同的专题标题。
组件块 blocks（自上而下，像 HTML 区块）：
  - {"kind":"header","title","subtitle"?,"cover"?:图片URL,"display"?:"banner|hero|minimal|ticket"}
  - {"kind":"text","text","when"?,"display"?:"body|quote|callout|big"}  文案里可写已声明指标占位，如 {c:属性id} {money}
  - {"kind":"notice","text","tone":"info|warn|good","when"?}
  - {"kind":"stats","items":[{"label","metric"}],"display"?:"tiles|big|bars|inline"}  显示数值（bars 按 0~100 画进度）
  - {"kind":"list","title"?,"items":[{"id","title","subtitle"?,"meta"?,"image"?,"badge"?,"action"?,"when"?}],"display"?:"rows|cards|grid|timeline|numbered|chips|carousel"}
  - {"kind":"feed","posts":[{"id","author","avatar"?,"text","image"?,"time"?,"likes"?}],"display"?:"cards|masonry|thread"}
  - {"kind":"chat","contact","avatar"?,"messages":[{"from":"me|them","text","time"?}]}
  - {"kind":"buttons","items":[{"id","label","style":"primary|plain","action"}],"display"?:"stack|row|grid|pills"}
  - {"kind":"divider"}
动作 action：{"go"?:页面id,"effects"?:[{"metric","delta"}|{"flag","delta","set"?}|{"rel":npcId,"delta"}],"when"?:[条件],"lockedHint"?,"toast"?,"once"?:true,"cooldownDays"?,"log"?:"写进剧情的一句话","storyBridge"?:true,"timeMin"?:推进分钟数,"apCost"?:扣行动点数}
条件：{"metric","op":"gte|lte","value"} | {"flag","op","value"} | {"rel":npcId,"op","value"}
metric 只能用：${attrLine}。未在本作品声明的内置指标（money/stress/energy/fame/reputation/works）禁止使用。若列表含 money，花钱用 {"metric":"money","delta":-数额} 并配 when 检查余额。
平台 AI：text / list / feed 可加 "ai":{"prompt":"结合当前世界写什么"}；items/posts/text 可先留空或占位，玩家打开或点刷新时由平台 AI 按存档现写（扣平台积分）。需要「融入剧情」时给按钮 action.storyBridge=true 并写非空 log。
游戏代价：制作人确认「游戏耗时/行动点」时，关键按钮必须写 timeMin 和/或 apCost；禁止只做静态列表海报。
主操作闭环：首页或主 Tab 至少有一个可结算动作（effects / once / cooldownDays / log / storyBridge / timeMin / apCost），或（仅当允许平台 AI 时）用 ai.prompt + 刷新当主任务。禁止只堆课表/气氛文案、没有任何可点结算。
禁止任意脚本与外网请求；AI 只走平台线路。效果数值要克制，配合 cooldownDays / once 防止刷数值。`;
}

/* ═══ 沙盒运行时：实时预览用，不读写任何存档 ═══ */
export type KkSandbox = {
  metrics: Record<string, number>;
  flags: Record<string, number>;
  rel: Record<string, number>;
  day: number;
  /** 功能注释：预览模拟行动点，不写存档 */
  ap: number;
};
const SANDBOX_BASE: Record<string, number> = { money: 5000, stress: 20, energy: 100, fame: 0, reputation: 50, works: 0 };
const SANDBOX_AP = 8;

/** 初始沙盒：内置指标给常见初值，应用里引用到的属性给 50（可在预览面板调整） */
export function kkSandboxInit(spec: KkAppSpec | null, seed?: Partial<KkSandbox>): KkSandbox {
  const metrics: Record<string, number> = { ...SANDBOX_BASE };
  for (const m of spec ? collectKkAppMetrics(spec) : []) if (!(m in metrics)) metrics[m] = 50;
  return {
    metrics: { ...metrics, ...(seed?.metrics ?? {}) },
    flags: { ...(seed?.flags ?? {}) },
    rel: { ...(seed?.rel ?? {}) },
    day: seed?.day ?? 0,
    ap: seed?.ap ?? SANDBOX_AP,
  };
}

export const kkSandboxRead = (s: KkSandbox, metric: string) => s.metrics[metric] ?? 0;

export function kkSandboxCond(c: KkAppCond, s: KkSandbox): boolean {
  const have = "metric" in c ? kkSandboxRead(s, c.metric) : "flag" in c ? s.flags[c.flag] ?? 0 : s.rel[c.rel] ?? 0;
  return c.op === "lte" ? have <= c.value : have >= c.value;
}

export function kkSandboxApply(effects: KkAppEffect[], s: KkSandbox, label: (metric: string) => string = (m) => m): { next: KkSandbox; changes: string[] } {
  const next: KkSandbox = { ...s, metrics: { ...s.metrics }, flags: { ...s.flags }, rel: { ...s.rel } };
  const changes: string[] = [];
  const fmt = (d: number) => `${d > 0 ? "+" : ""}${d}`;
  for (const e of effects) {
    if ("metric" in e) {
      const floor = e.metric !== "money";
      const v = (next.metrics[e.metric] ?? 0) + e.delta;
      next.metrics[e.metric] = floor ? Math.max(0, v) : v;
      changes.push(`${label(e.metric)} ${fmt(e.delta)}`);
    } else if ("flag" in e) next.flags[e.flag] = e.set ? e.delta : (next.flags[e.flag] ?? 0) + e.delta;
    else { next.rel[e.rel] = Math.max(0, Math.min(100, (next.rel[e.rel] ?? 0) + e.delta)); changes.push(`与 ${e.rel} 关系 ${fmt(e.delta)}`); }
  }
  return { next, changes };
}
