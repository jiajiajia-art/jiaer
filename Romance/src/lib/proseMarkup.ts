/**
 * 功能注释：旁白内联标记 → 渲染 token。
 * 'xxx' / 「xxx」→ 物品；"xxx" / “xxx”→ 对话；*xxx*→ 动作/心理；其余→叙述。
 * 对话结束后换行；段落空行保留；动作不单独成行。
 */

export type ProseMarkKind = "text" | "item" | "dialogue" | "action";

export type ProseMarkToken = {
  kind: ProseMarkKind;
  /** 去掉包裹符后的正文 */
  text: string;
  /** 对话结束后建议换行（动作不触发） */
  breakAfter?: boolean;
};

/** 单引号 / 直角引号物品；双引号对话；星号动作。按出现顺序左到右匹配。 */
const MARK_RE =
  /('([^'\n]{1,64})')|(「([^」\n]{1,64})」)|("([^"\n]+)")|(“([^”\n]+)”)|(\*([^*\n]+)\*)/g;

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** 把一段旁白拆成 token；对话 token 默认带 breakAfter（段末除外由调用方裁） */
export function tokenizeProseMarkup(src: string): ProseMarkToken[] {
  const text = String(src ?? "");
  if (!text) return [];
  const out: ProseMarkToken[] = [];
  let last = 0;
  MARK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = MARK_RE.exec(text)) !== null) {
    if (m.index > last) out.push({ kind: "text", text: text.slice(last, m.index) });
    if (m[2] != null) out.push({ kind: "item", text: m[2] });
    else if (m[4] != null) out.push({ kind: "item", text: m[4] });
    else if (m[6] != null) out.push({ kind: "dialogue", text: m[6], breakAfter: true });
    else if (m[8] != null) out.push({ kind: "dialogue", text: m[8], breakAfter: true });
    else if (m[10] != null) out.push({ kind: "action", text: m[10] });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ kind: "text", text: text.slice(last) });
  // 段末对话不必再多插一个空行感换行
  for (let i = out.length - 1; i >= 0; i--) {
    if (out[i].kind === "dialogue") {
      out[i] = { ...out[i], breakAfter: false };
      break;
    }
    if (out[i].kind !== "text" || out[i].text.trim()) break;
  }
  return out;
}

/**
 * 按段落拆开后 tokenize。
 * 段落之间空行；段内对话结束换行；动作保持行内。
 */
export function parseProseMarkup(src: string): ProseMarkToken[][] {
  const raw = String(src ?? "").replace(/\r\n?/g, "\n");
  if (!raw.trim()) return [];
  return raw
    .split(/\n{2,}/)
    .map((para) => para.replace(/\n+/g, " ").trim())
    .filter(Boolean)
    .map(tokenizeProseMarkup);
}

/** 正则替换成 HTML（无 React 场景 / 预览用） */
export function proseMarkupToHtml(src: string): string {
  const paras = parseProseMarkup(src);
  if (!paras.length) return "";
  return paras
    .map((tokens) => {
      let html = "";
      for (const t of tokens) {
        const body = escapeHtml(t.text);
        if (t.kind === "item") html += `<span class="story-item">${body}</span>`;
        else if (t.kind === "dialogue") html += `<span class="story-speech">${body}</span>`;
        else if (t.kind === "action") html += `<em class="story-em">${body}</em>`;
        else html += body;
        if (t.breakAfter) html += "<br>";
      }
      return html;
    })
    .join("<br><br>");
}