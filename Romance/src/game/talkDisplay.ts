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
 * 功能注释：把当面回应拆成气泡。按换行分句，单条与总条数有上限，但不再先砍整段到 300 字。
 */
export function talkBubbles(display: string): string[] {
  const parts = display
    .trim()
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, TALK_BUBBLE_MAX_COUNT)
    .map((s) => (s.length > TALK_BUBBLE_MAX_CHARS ? s.slice(0, TALK_BUBBLE_MAX_CHARS) : s));
  return parts;
}
