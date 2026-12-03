/**
 * 功能注释：AI 回合状态块的纯解析（无依赖，便于单测）；归一化在 lib/ai.ts 的 normalizeStep。
 */
export type StepParseFail = "no-json" | "truncated" | "invalid";

const REPLY_SECTION = /^\s*(?:#{1,6}\s*)?(?:\*{1,2})?[【\[]\s*([^】\]\n]+)\s*[】\]]\s*(?:\*{1,2})?\s*[:：]?\s*$/;
const UI_SECTIONS = new Set(["游戏信息", "剧情选项", "行动选项", "可选行动", "可选", "选项"]);

const STATUS_LINE = /^\s*(?:#{1,6}\s*)?\*{0,2}\s*(?:[【\[]\s*)?(当前时间|当前地点|当前天气)\s*[】\]]?\s*[:：]\s*(.*)$/;
const STATUS_NOTE = /^\s*[〔【\[(（]\s*注\s*[:：]/;
/** 演艺生涯阶段词：非演艺题材也常被模型抄进 system / 旁白，展示前要剥掉 */
const CAREER_PHASE = /素人期|起步期|上升期|转型期|冲刺期|终局周/;
const WEEK_PHASE_LEAD = /^\s*第\s*[一二三四五六七八九十百零\d]+\s*周\s*[·•・]\s*(?:素人期|起步期|上升期|转型期|冲刺期|终局周)\s*[:：]?\s*/;
const SITUATION_DUMP = /局势(?:摘要)?|近况摘要|状态摘要|仍在『[^』]+』阶段/;

/* 兜底：模型把面板数值抄进正文（「康健 94」「演技185」）。按属性名就地剥掉，保留前后剧情。 */
let leakRe: RegExp | null = null;
let extraLeakLabels: string[] = [];
const BUILTIN_LEAK = [
  "名气", "口碑", "压力", "负责人信任", "信任值", "黑粉", "好感度?", "爱慕值?", "心动值?",
  "行动点", "行动力", "精力值?", "八维", "康健", "体力", "心情", "资金", "银两", "声望",
  "演技", "歌艺", "舞蹈", "外形", "微操", "商务", "综艺", "直播",
];
const escapeLeak = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** 功能注释：同步本局建角属性中文名，供正文剥「属性名 + 数字」泄露 */
export function setStatLeakLabels(labels: Iterable<string> | undefined) {
  const next = [...new Set(
    [...(labels ?? [])]
      .map((x) => String(x ?? "").trim())
      .filter((x) => x.length >= 2 && x.length <= 12 && !/^\d+$/.test(x)),
  )].sort((a, b) => b.length - a.length);
  const same = next.length === extraLeakLabels.length && next.every((x, i) => x === extraLeakLabels[i]);
  if (same) return;
  extraLeakLabels = next;
  leakRe = null;
}
function leakPattern(): RegExp {
  if (leakRe) return leakRe;
  const names = [...BUILTIN_LEAK, ...extraLeakLabels.map(escapeLeak)];
  // 功能注释：只剥「康健 94 / 康健：94」这类绝对面板数；带 ± 的变化值留给正文彩色标签解析
  leakRe = new RegExp(
    `(?:${names.join("|")})\\s*(?:值|度|分)?\\s*(?:[:：为是]\\s*)?\\s*(?![+＋\\-−－])\\d{1,4}(?![万千百元块岁年月日号点时分秒周天])`,
    "g",
  );
  return leakRe;
}
/** 功能注释：剥掉模型漏出的 HTML 注释 / MEMO 元标记（如 `<!--MEMO:相识-->`），不当剧情展示 */
export function stripProseNoise(text: string): string {
  return String(text ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<\/?(?:MEMO|NOTE|SYSTEM|DEBUG|META|STATUS)(?:\s[^>]*)?\/?>/gi, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n");
}

/** 功能注释：就地去掉「康健 94」这类面板泄露；「康健 +2 / 压力-4」等变化值保留，供 UI 解析成标签 */
export function dropStatLeaks(line: string): string {
  const base = stripProseNoise(line);
  if (!base) return "";
  if (!/\d/.test(base)) return base.trim();
  const scrubbed = base
    .replace(leakPattern(), "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/([「『“‘])\s+/g, "$1")
    .replace(/\s+([」』”’])/g, "$1")
    .replace(/(去年|近来|眼下|此刻|当下)\s*(……|…|\.{2,})/g, "$1$2")
    .trim();
  if (!scrubbed || /^[「『“‘]?[」』”’]?$/.test(scrubbed)) return "";
  return scrubbed;
}

/**
 * 功能注释：旁白里的日历戳（「第 1 周 0100.03.10 周三，新的一日…」）。
 * 周数/日期已在顶栏展示；这类开场或收尾不当剧情。
 */
const CALENDAR_STAMP_LEAD =
  /^\s*第\s*[一二三四五六七八九十百零\d]+\s*周\s*[·•・\s]*\d{3,4}[./\-年]\d{1,2}[./\-月]\d{1,2}\s*日?\s*周[一二三四五六日天]/u;
const CALENDAR_STAMP_FLUFF = /新的一[日天]|就此开始|晨光里开始|从这?[里院]?.*开始/;

/** 整段是「第 N 周 + 日期 + 星期」日历戳，或戳后只跟「新的一日…」空话 → 丢弃 */
export function isCalendarStampNarration(text: string | undefined | null): boolean {
  const raw = String(text ?? "").trim();
  if (!raw || raw.length > 120) return false;
  if (!CALENDAR_STAMP_LEAD.test(raw)) return false;
  const rest = raw.replace(CALENDAR_STAMP_LEAD, "").replace(/^[，,、：:\s]+/, "").trim();
  if (!rest || rest.length <= 8) return true;
  // 戳后只剩「新的一日，正从这院安静的晨光里开始」一类空壳
  return rest.length <= 40 && CALENDAR_STAMP_FLUFF.test(rest);
}

/**
 * 功能注释：丢掉「第 N 周 · 素人期：……」这类局势回声，以及「去与不去，由你定夺」这类复述选项的空提示。
 * 真数值走 state_diff；system 只留玩家需要看的短提示（门锁、时限等），不替底部选项说话。
 */
export function sanitizeSystemTip(text: string | undefined | null): string | undefined {
  const raw = String(text ?? "").trim();
  if (!raw) return undefined;
  const cleaned = raw
    .replace(WEEK_PHASE_LEAD, "")
    .replace(/(^|[；;\n])\s*第\s*[一二三四五六七八九十百零\d]+\s*周\s*[·•・]\s*(?:素人期|起步期|上升期|转型期|冲刺期|终局周)\s*[:：]?/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (!cleaned) return undefined;
  // 整段仍是阶段回声 / 局势摘要：不展示
  if (CAREER_PHASE.test(cleaned) && /主线|阶段|入府|仍在/.test(cleaned)) return undefined;
  if (/^(?:局势(?:摘要)?|近况摘要|状态摘要)\s*[:：]?$/u.test(cleaned)) return undefined;
  if (SITUATION_DUMP.test(cleaned) && (cleaned.length > 12 || CAREER_PHASE.test(raw))) return undefined;
  if (/^第\s*[一二三四五六七八九十百零\d]+\s*周\s*[·•・]/.test(cleaned) && /主线|阶段/.test(cleaned)) return undefined;
  // 原文带生涯阶段词且剥完只剩空泛摘要：仍丢弃
  if (CAREER_PHASE.test(raw) && /^(?:局势(?:摘要)?|近况摘要|状态摘要)/u.test(cleaned)) return undefined;
  // 功能注释：复述选项的元提示（由你定夺 / 去与不去）对玩家无信息量，阅读时剥掉
  if (isMetaChoiceTip(cleaned)) return undefined;
  return cleaned;
}

/** 功能注释：把选择权抛回玩家、或复述「去不去/何时去」的空壳 system，不当正文展示 */
export function isMetaChoiceTip(text: string | undefined | null): boolean {
  const s = String(text ?? "").trim();
  if (!s || s.length > 80) return false;
  if (/由你定夺|由你决定|由你做主|悉听尊便|全凭你|随你(?:安排|心意|便)|看你怎么选|请自行(?:选择|决定|定夺)/.test(s)) return true;
  if (/(?:去与不去|要不要去|是否前往|去或不去).{0,12}(?:何时|什么时候)?/.test(s) && /定夺|决定|选择|由你|随你/.test(s)) return true;
  if (/^(?:请)?(?:选择|决定|定夺)(?:吧|吧。|。)?$/.test(s)) return true;
  return false;
}

export function splitReplyStatus(text: string) {
  const world: { time?: string; location?: string; weather?: string } = {};
  let afterStatus = false;
  let inStatusNote = false;
  const prose = text.split("\n").filter((line) => {
    const match = STATUS_LINE.exec(line);
    if (!match) {
      if (inStatusNote || (afterStatus && STATUS_NOTE.test(line))) {
        inStatusNote = !/[〕】\]）)]\s*$/.test(line);
        return false;
      }
      if (line.trim()) afterStatus = false;
      return true;
    }
    afterStatus = true;
    inStatusNote = /〔\s*注\s*[:：]/.test(match[2]) && !match[2].includes("〕");
    const value = match[2].split(/[】\]〔]|\s+[(（]\s*注\s*[:：]/, 1)[0].replace(/\*{1,2}$/, "").trim();
    if (value) {
      const key = match[1] === "当前时间" ? "time" : match[1] === "当前地点" ? "location" : "weather";
      world[key] = value;
    }
    return false;
  }).join("\n");
  return { prose, world };
}

/** 过滤模型输出的游戏面板，保留独立的剧情正文。 */
export function splitReplyUiSections(text: string): { prose: string; hasUiSections: boolean } {
  const { lines, hasUiSections } = filterReplyUiSections(text.split("\n"), (line) => line);
  return { prose: lines.join("\n").trim(), hasUiSections };
}

export function filterReplyUiSections<T>(entries: T[], textOf: (entry: T) => string | undefined) {
  let inUiSection = false;
  let hasUiSections = false;
  const lines = entries.filter((entry) => {
    const line = textOf(entry);
    if (line === undefined) return true;
    const heading = REPLY_SECTION.exec(line)?.[1].trim();
    if (heading && UI_SECTIONS.has(heading)) {
      inUiSection = true;
      hasUiSections = true;
    } else if (heading === "剧情正文" || heading === "正文") {
      inUiSection = false;
    }
    return !inUiSection;
  });
  return { lines, hasUiSections };
}

/* 本地容错：去掉 // 与 /* *\/ 注释（不碰字符串里的内容）、尾逗号 */
export function cleanJsonLoose(src: string): string {
  let out = "", inStr = false, esc = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i], nx = src[i + 1];
    if (inStr) {
      out += ch;
      if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') { inStr = true; out += ch; continue; }
    if (ch === "/" && nx === "/") { while (i < src.length && src[i] !== "\n") i++; out += "\n"; continue; }
    if (ch === "/" && nx === "*") { i += 2; while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) i++; i++; continue; }
    out += ch;
  }
  return out.replace(/,\s*([}\]])/g, "$1");
}

/** 功能注释：括号是否配平（忽略字符串内），用来判断状态块是不是被截断 */
export function balanced(src: string): boolean {
  let depth = 0, inStr = false, esc = false;
  for (const ch of src) {
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
  }
  return depth === 0 && !inStr;
}

/**
 * 功能注释：解析 AI 回合输出的状态块，并给出失败原因。
 * 容错：```json 块缺结尾 ``` 时取到末尾；无代码块时取第一个 { 到最后一个 }；去注释与尾逗号。
 * 被截断（括号不配平）的块一律判失败，绝不硬补——状态不完整时宁可重生成也不要半套结算。
 */
export function parseStepJson(full: string): { obj: Record<string, unknown> | null; reason?: StepParseFail } {
  let jsonStr = "";
  const closed = full.match(/```json\s*([\s\S]*?)```/i) || full.match(/```\s*(\{[\s\S]*?)```/);
  if (closed) jsonStr = closed[1];
  else {
    const open = full.search(/```json/i);
    if (open >= 0) jsonStr = full.slice(open).replace(/^```json/i, "");
    else {
      const start = full.indexOf("{");
      const end = full.lastIndexOf("}");
      if (start >= 0) jsonStr = end > start ? full.slice(start, end + 1) : full.slice(start);
    }
  }
  if (!jsonStr.trim()) return { obj: null, reason: "no-json" };
  const tries = [jsonStr, cleanJsonLoose(jsonStr)];
  for (const t of tries) {
    try {
      const obj = JSON.parse(t);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return { obj: obj as Record<string, unknown> };
    } catch { /* 下一种 */ }
  }
  return { obj: null, reason: balanced(cleanJsonLoose(jsonStr).trim()) ? "invalid" : "truncated" };
}

