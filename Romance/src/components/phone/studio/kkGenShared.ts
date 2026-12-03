/**
 * 工坊与游戏 SDK 共用：设计方向（防同质化）、本局字段读取、工具定义。
 * 抽出来是为了让 SDK 的无界面生成与对话工坊走同一套提示词与校验。
 */
import type { ToolDef } from "../../../lib/ai";
import { asModArray } from "../../../lib/asModArray";
import { getWorldSlot } from "../../../mods/registry";
import { phoneAppEditTools } from "../../../../../src/lib/phoneAppAiChat";
import { extractWorldGameFields, type WorldGameField } from "../../../../../src/lib/phoneAppCodeUpload";
import type { PlayerKkApp } from "./kkPlayer";

/** 功能注释：平台 tools 是 OpenAI 包装；Romance completeWithTools 要扁平 ToolDef */
export const phoneAppTools = (): ToolDef[] => phoneAppEditTools().map((t) => t.function);

/** 功能注释：只取本作品已声明指标（workMetricKeys），禁止把引擎常驻 money/stress 等当成可用字段 */
export function worldFieldsFromGame(): WorldGameField[] {
  try {
    return extractWorldGameFields({
      customAttrs: asModArray<{ id: string; label?: string }>(getWorldSlot("customAttrs")),
      stats: getWorldSlot("stats"),
      startMoney: getWorldSlot("startMoney"),
      moneyLabel: getWorldSlot("moneyLabel"),
    });
  } catch {
    return [];
  }
}

/** 功能注释：开场例子池——按应用 id 轮换 3 个，不再每次都是记账 */
export const STARTER_IDEAS = [
  "做一个记账本", "书院课堂：讲师与课程", "粉丝墙留言板", "养花日记", "夜市摊位地图", "江湖情报站",
  "衣橱搭配图鉴", "失物招领板", "今日运势签", "宠物领养站", "社团招新墙", "旅行票根收藏",
] as const;

/** 功能注释：设计方向池——每个新应用按 id 随机分到一个，写进提示词，避免所有应用长成同一张脸 */
export const DESIGN_DIRECTIONS = [
  { name: "手账拼贴", look: "mood=paper · font=serif · corner=soft", layout: "stats big + list timeline + buttons row" },
  { name: "报刊排版", look: "mood=mono · font=serif · corner=sharp", layout: "header minimal + list numbered + text quote" },
  { name: "霓虹夜市", look: "mood=night · font=sans · corner=soft", layout: "header hero + list grid + list cards" },
  { name: "终端情报", look: "mood=terminal · font=mono · corner=sharp", layout: "text callout + list rows + buttons pills" },
  { name: "糖果贴纸", look: "mood=candy · font=round · corner=round", layout: "feed masonry + buttons pills + list chips" },
  { name: "林间图鉴", look: "mood=forest · font=round · corner=soft", layout: "stats bars + list cards + buttons grid" },
  { name: "日落杂志", look: "mood=sunset · font=serif · corner=round", layout: "header hero + list carousel + text quote" },
  { name: "票根收藏", look: "mood=ink · font=mono · corner=sharp", layout: "header ticket + list timeline + stats inline" },
  { name: "极简工具", look: "mood=clean · font=sans · corner=sharp", layout: "header minimal + list chips + buttons row" },
  { name: "墨蓝书卷", look: "mood=ink · font=serif · corner=soft", layout: "list numbered + text big + buttons grid" },
] as const;

export const seedOf = (id: string) => {
  let h = 2166136261;
  for (let i = 0; i < id.length; i++) h = Math.imul(h ^ id.charCodeAt(i), 16777619) >>> 0;
  return h;
};
export const designIndexFor = (a: Pick<PlayerKkApp, "id" | "design">) =>
  typeof a.design === "number" ? ((a.design % DESIGN_DIRECTIONS.length) + DESIGN_DIRECTIONS.length) % DESIGN_DIRECTIONS.length : seedOf(a.id) % DESIGN_DIRECTIONS.length;
export const designDirectionFor = (a: Pick<PlayerKkApp, "id" | "design">) => DESIGN_DIRECTIONS[designIndexFor(a)];
export const starterIdeasFor = (id: string) => {
  const h = seedOf(id);
  const out: string[] = [];
  for (let k = 0; out.length < 3 && k < STARTER_IDEAS.length; k++) {
    const idea = STARTER_IDEAS[(h + k * 5) % STARTER_IDEAS.length];
    if (!out.includes(idea)) out.push(idea);
  }
  return out;
};

export function designPromptLine(a: Pick<PlayerKkApp, "id" | "design">): string {
  const d = designDirectionFor(a);
  return `【本应用设计方向·随机分配，防同质化】「${d.name}」：${d.look}；推荐版式 ${d.layout}。除非玩家明确要别的风格，落地时按这个方向写 theme 与各积木 display；可以按内容微调版式，但不要退回「白卡 rows 列表 + 整宽按钮 stack」的默认长相。引导到「页面」阶段提问时，选项里可带上这个风格（写成「${d.name}：…」配一句画面描述），另给气质明显不同的选项。`;
}

