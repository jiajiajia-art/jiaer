/**
 * 当面交谈掉落：把 AI 给出的物品写入行囊（与主线 items_add 同口径）。
 */
import type { GameState } from "../lib/types";
import { uid } from "../lib/store";
import { normalizeStoryItemFields } from "../lib/itemHtml";
import { findCustomItem } from "./mapedits";
import { worldItemById } from "../mods/registry";

export type TalkLootItem = { id?: string; name?: string; desc?: string; html?: string };

/** 功能注释：当面交谈获物；同名已在包里则跳过；新物写入 storyItems（可带展开用 html） */
export function grantTalkItems(
  g: GameState,
  items: TalkLootItem[] | undefined | null,
): { next: GameState; gained: { id: string; name: string }[] } {
  if (!Array.isArray(items) || !items.length || !g.sim) return { next: g, gained: [] };
  const next = structuredClone(g) as GameState;
  const bag = (next.sim!.bag ??= []);
  const gained: { id: string; name: string }[] = [];
  for (const item of items.slice(0, 4)) {
    if (!item || typeof item !== "object") continue;
    const id = typeof item.id === "string" ? item.id.trim() : "";
    const known = id ? worldItemById(id) ?? findCustomItem(next, id) ?? next.storyItems?.[id] : undefined;
    const name = known?.name ?? (typeof item.name === "string" ? item.name.trim().slice(0, 80) : "");
    if (!name) continue;
    const already = bag.some((key) =>
      (known && key === id)
      || (next.storyItems?.[key] ?? worldItemById(key) ?? findCustomItem(next, key) ?? next.itemMemo?.[key])?.name === name,
    );
    if (already) continue;
    const key = known ? id : `story-item-${uid()}`;
    if (!known) {
      (next.storyItems ??= {})[key] = normalizeStoryItemFields({
        name,
        desc: typeof item.desc === "string" ? item.desc : undefined,
        html: typeof item.html === "string" ? item.html : undefined,
      });
    }
    bag.push(key);
    gained.push({ id: key, name });
  }
  if (!gained.length) return { next: g, gained: [] };
  next.updatedAt = Date.now();
  return { next, gained };
}

/** 功能注释：弹出「已收入行囊」条（与主线获物同一事件） */
export function notifyTalkLoot(gained: { id: string; name: string }[]) {
  if (!gained.length || typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("romance:item-acquired", {
    detail: gained.map((x) => ({ id: x.id, name: x.name, quantity: 1 })),
  }));
}
