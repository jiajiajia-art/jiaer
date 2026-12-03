/**
 * 当面交谈文本显示：流式过程与最终气泡共用同一套抽取规则，
 * 避免「先露出整段台词/旁白，收成 JSON 后只剩微信结果摘要」的落差。
 */

export type TalkReply = {
  mode?: string;
  reply?: string;
  wx?: string;
  memo?: string;
  love?: number | string;
  favor?: number | string;
  act?: string;
  items_give?: unknown;
};

/** 单条气泡字数上限；整轮最多 3 条，避免再砍到 300 字把旁白裁没 */
export const TALK_BUBBLE_MAX_CHARS = 480;
export const TALK_BUBBLE_MAX_COUNT = 3;

/** 功能注释：从半截/完整 JSON 取出 reply 字段，供流式逐字显示 */
export function partialTalkReply(full: string): string {
  const m = full.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!m) return "";
  return m[1].replace(/\\n/g, "\n").replace(/\\"/g, '"').replace(/\\(.)/g, "$1");
}

/** 功能注释：去掉 markdown 围栏，便于识别 JSON 与前置旁白 */
export function stripTalkFence(raw: string): string {
  return raw.replace(/```(?:json)?/gi, "").trim();
}

/**
 * 功能注释：模型常在 JSON 前先写出口语/旁白；这段不能在出现 "reply" 后被丢掉。
 * 返回 `{` 之前的正文（无 JSON 时整段都算正文）。
 */
export function proseBeforeTalkJson(raw: string): string {
  const t = stripTalkFence(raw).trimStart();
  if (!t) return "";
  const i = t.indexOf("{");
  if (i < 0) return t.trim();
  if (i === 0) return "";
  return t.slice(0, i).trim();
}

/** 功能注释：是否像「只交代加微信结果」的短摘要，而非当面说出口的过程 */
export function isTalkResultSummary(text: string): boolean {
  const t = text.replace(/\s+/g, "");
  if (!t) return true;
  if (t.length > 80) return false;
  return /(同意|接受|拒绝|婉拒|搁置).{0,12}(微信|传讯|好友|申请|请求)|(微信|传讯|好友).{0,12}(同意|接受|拒绝|婉拒|搁置|通过|未通过)/.test(t);
}

/**
 * 功能注释：合并 JSON 前旁白与 reply 字段——保留更长的说话过程，结果摘要不得覆盖台词。
 * 两者不同且都有内容时并列保留（旁白在前、reply 在后）。
 */
export function mergeTalkDisplayText(prose: string, jsonReply: string): string {
  const a = prose.trim();
  const b = jsonReply.trim();
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;
  if (a.includes(b)) return a;
  if (b.includes(a)) return b;
  // reply 只是加好友结果短句时，优先保留前置说话过程
  if (isTalkResultSummary(b) && !isTalkResultSummary(a)) return a;
  if (isTalkResultSummary(a) && !isTalkResultSummary(b)) return b;
  return `${a}\n${b}`;
}

/**
 * 功能注释：流式展示文本。JSON 到达后仍挂住前置旁白，避免气泡突然缩成结果句。
 */
export function liveTalkText(full: string): string {
  const t = stripTalkFence(full).trimStart();
  if (!t || /^i(g(n(o(r(e)?)?)?)?)?\W*$/i.test(t)) return "";
  const prose = proseBeforeTalkJson(t);
  if (t.startsWith("{") || /"reply"/.test(t)) {
    return mergeTalkDisplayText(prose, partialTalkReply(t));
  }
  return t;
}

/** 功能注释：解析当面交谈 JSON；失败时把纯文本当台词，避免误判为无视 */
export function parseTalkReply(raw: string): TalkReply | null {
  const t = stripTalkFence(raw);
  const a = t.indexOf("{");
  const b = t.lastIndexOf("}");
  if (a >= 0 && b > a) {
    try {
      return JSON.parse(t.slice(a, b + 1)) as TalkReply;
    } catch {
      /* 走下方半截 reply / 纯文本兜底 */
    }
    const r = partialTalkReply(t);
    if (r) return { mode: "talk", reply: r };
  }
  if (/^\W*ignore\W*$/i.test(t)) return { mode: "ignore" };
  const prose = proseBeforeTalkJson(t) || t;
  return prose ? { mode: "talk", reply: prose } : null;
}

/**
 * 功能注释：从完整模型输出得到「最终应显示的 NPC 文本」+ 结构化字段。
 * 显示层用 merge 后的台词；wx/memo/爱慕等仍读 JSON。
 */
export function resolveTalkDisplay(raw: string): { parsed: TalkReply | null; display: string } {
  const parsed = parseTalkReply(raw);
  const prose = proseBeforeTalkJson(raw);
  const jsonReply = typeof parsed?.reply === "string" ? parsed.reply : "";
  const display = mergeTalkDisplayText(prose, jsonReply).trim();
  return { parsed, display };
}

/**
 * 功能注释：第三人称旁白 / 语气点评——不当面对话，气泡里不出现。
 * 有「」『』“” 台词、或整句是括号神态的，不算旁白。
 */
export function isTalkNarrationAside(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (/[「」『』]/.test(t) || /“[^”]{2,}”/.test(t)) return false;
  const bare = t.replace(/[（(][^）)]*[）)]/g, "").replace(/\s+/g, "").trim();
  if (!bare) return false; // 纯括号神态，保留
  if (/(语气|神色|神情|声音|眼神|脸色).{0,8}(还是|听不出|看不出|似乎|仿佛|平的|淡的|冷的)/.test(bare)) return true;
  if (/听不出恼|看不出情绪|语气平平|不动声色/.test(bare)) return true;
  if (/你只听见|你看见|你注意到|盖头下/.test(bare)) return true;
  // 舞台调度式第三人称动作描写（无引号）；不误伤「她不是故意的」这类口语
  if (
    /^(她|他|对方)(?:正|在|把|将|又)?(?:看|听|笑|点|递|站|坐|走|望|抬|低|皱|拢|转|放|退|捏|立|拨|滑|近|伸出|抬起)/.test(bare)
    && bare.length >= 10
  ) return true;
  if (bare.length >= 40 && /(?:她|他).*(?:了|着|过)/.test(bare) && !/[!?？！]/.test(bare) && !/^(我|你)/.test(bare)) return true;
  return false;
}

/** 功能注释：同行里旁白夹「台词」时，只留引号台词与括号神态 */
export function keepTalkFaceText(text: string): string {
  const t = text.trim();
  if (!t || isTalkNarrationAside(t)) return "";
  const quotes = t.match(/「[^」]*」|『[^『』]*』|“[^”]*”/g);
  if (quotes?.length) {
    const gestures = t.match(/[（(][^）)]{1,40}[）)]/g) ?? [];
    const firstQ = t.search(/[「『“]/);
    const lastQ = Math.max(t.lastIndexOf("」"), t.lastIndexOf("』"), t.lastIndexOf("”"));
    const before = gestures.filter((g) => t.indexOf(g) < firstQ);
    const after = gestures.filter((g) => t.indexOf(g) > lastQ);
    return [...before, ...quotes, ...after].join("").trim();
  }
  return t;
}

/**
 * 功能注释：把当面回应拆成气泡。按换行分句；滤掉第三人称旁白，只留说出口的话与括号神态。
 */
export function talkBubbles(display: string): string[] {
  const parts = display
    .trim()
    .split(/\n+/)
    .map((s) => keepTalkFaceText(s))
    .filter(Boolean)
    .slice(0, TALK_BUBBLE_MAX_COUNT)
    .map((s) => (s.length > TALK_BUBBLE_MAX_CHARS ? s.slice(0, TALK_BUBBLE_MAX_CHARS) : s));
  return parts;
}

/** 功能注释：流式预览也走同一套过滤，避免旁白先闪一下再消失 */
export function faceTalkLiveText(full: string): string {
  return talkBubbles(liveTalkText(full)).join("\n");
}
