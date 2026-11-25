/* 行囊物件 HTML：识别自带版式、规整 storyItems 字段（无 AI 依赖，避免与 ai.ts 循环引用） */

const ITEM_HTML_MAX = 80_000;

function stripFences(raw: string): string {
  const t = raw.trim();
  const m = t.match(/^```(?:html|HTML)?\s*([\s\S]*?)```\s*$/);
  return (m ? m[1] : t).trim();
}

/** 功能注释：从模型回复 / 物品字段抽出可展示的 HTML；无根标签则失败 */
export function extractItemHtml(raw: string): string | null {
  const body = stripFences(raw);
  if (!body) return null;
  const lower = body.toLowerCase();
  if (!lower.includes("<html") && !lower.includes("<!doctype") && !lower.includes("<div") && !lower.includes("<body")) {
    return null;
  }
  return body
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")
    .trim()
    .slice(0, ITEM_HTML_MAX);
}

/** 功能注释：物品自带版式（html 字段，或 desc 本身就是整段 HTML） */
export function authoredItemHtml(item: { html?: string; desc?: string }): string | null {
  if (item.html) {
    const fromField = extractItemHtml(item.html);
    if (fromField) return fromField;
  }
  if (item.desc) return extractItemHtml(item.desc);
  return null;
}

/** 功能注释：写入 storyItems 时规整 desc / html，避免把 HTML 当短描述截断 */
export function normalizeStoryItemFields(raw: { name: string; desc?: string; html?: string }): { name: string; desc: string; html?: string } {
  const name = raw.name.trim().slice(0, 80) || "物品";
  const html = authoredItemHtml(raw) ?? undefined;
  const plainDesc = typeof raw.desc === "string" ? raw.desc.trim() : "";
  const desc = html
    ? (plainDesc && !extractItemHtml(plainDesc) ? plainDesc.slice(0, 240) : "")
    : plainDesc.slice(0, 240);
  return html ? { name, desc, html } : { name, desc };
}
