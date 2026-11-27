/* 行囊物件「查看」：无自带 HTML 时，按名称与描述生成可 iframe 展示的文书。 */
import { complete, isConfigured, type ChatMsg } from "./ai";
import { loadConfig } from "./store";
import { withPlaySampling } from "./sampling";
import type { GameState } from "./types";
import { extractItemHtml } from "./itemHtml";

export type ItemDocSource = { id: string; name: string; desc?: string; html?: string };
export { extractItemHtml, authoredItemHtml, normalizeStoryItemFields } from "./itemHtml";

function recentHint(game: GameState, name: string): string {
  const hay = name.trim();
  if (!hay) return "";
  const bits: string[] = [];
  for (const t of [...(game.story ?? [])].reverse()) {
    if (t.role !== "ai" || t.error) continue;
    const text = t.segments.map((s) => (s.kind === "dialogue" ? `${s.speaker}：${s.text}` : s.text)).join("\n");
    if (!text.includes(hay)) continue;
    bits.push(text.slice(0, 400));
    if (bits.length >= 2) break;
  }
  return bits.reverse().join("\n---\n");
}

export function buildItemDocMessages(game: GameState, item: ItemDocSource): ChatMsg[] {
  const tone = game.player?.background || game.world?.location || "";
  const recent = recentHint(game, item.name);
  const sys = `你是文书排版助手。根据物品名称与描述，生成一份可直接放入 iframe 的完整 HTML（含 <style> 内联样式），呈现该物件展开后的书面内容（折子、信件、清单、纸条、符箓等）。
硬性要求：
1. 只输出 HTML，不要 markdown 围栏、不要解释。
2. 不要使用外部资源、不要 SVG 装饰图标、不要 emoji 堆砌、不要 sparkles/星光类装饰。
3. 版式贴合物品性质与世界观；正文可读、留白合理；可用纸色/边框/印章感，但保持简洁。
4. 若描述信息不足，合理补全一份「看起来像真物件」的示例内容，勿写「此处省略」。`;
  const user = `物品名称：${item.name}
物品描述：${item.desc?.trim() || "（无）"}
场景提示：${tone || "按物品自身气质"}
近期相关剧情（可参考，勿整段照抄）：
${recent || "（暂无）"}
请直接输出完整 HTML。`;
  return [
    { role: "system", content: sys },
    { role: "user", content: user },
  ];
}

/** 功能注释：生成物件 HTML；未配置 AI / 空回复 / 抽不出 HTML 时抛错，供 UI 提示重试 */
export async function generateItemDocHtml(game: GameState, item: ItemDocSource): Promise<string> {
  const cfg = loadConfig();
  if (!isConfigured(cfg)) throw new Error("请先在设置里配置 AI，再查看物件文书");
  const raw = await complete(withPlaySampling(cfg, "creative"), buildItemDocMessages(game, item), 60_000);
  const html = extractItemHtml(raw);
  if (!html) throw new Error("文书生成失败，请重试");
  return html;
}
