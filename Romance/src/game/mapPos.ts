import { getWorldMap, getWorldRooms } from "../mods/registry";
import type { MapEdits } from "../lib/types";

/** 功能注释：作者在编辑器大地图上点的点位（rooms[id].mapX/mapY） */
export function roomPin(id: string): { x: number; y: number } | undefined {
  const r = getWorldRooms()[id];
  return typeof r?.mapX === "number" && typeof r?.mapY === "number" ? { x: r.mapX, y: r.mapY } : undefined;
}
/** 功能注释：手绘坐标 = 地图配置 hotspots → 作者点位 */
function handPos(mode: "panorama" | "single"): Record<string, { x: number; y: number }> {
  const out: Record<string, { x: number; y: number }> = {};
  for (const id of Object.keys(getWorldRooms())) { const p = roomPin(id); if (p) out[id] = p; }
  return { ...out, ...(getWorldMap().hotspots?.[mode] ?? {}) };
}

/* 自动点位：没有手绘坐标的地点，逐个挑选离已有点位（手绘 + 已排好的）最远的空位，避免标签互相遮挡 */
const autoCache = new Map<string, Record<string, { x: number; y: number }>>();
export function autoPos(id: string, mode: "panorama" | "single"): { x: number; y: number } {
  const hand = handPos(mode);
  const ids = Object.keys(getWorldRooms()).filter((r) => !(r in hand));
  const key = `${mode}|${Object.keys(hand).join(",")}|${ids.join(",")}`;
  let placed = autoCache.get(key);
  if (!placed) {
    placed = {};
    const taken = Object.values(hand).map((p) => ({ x: p.x, y: p.y }));
    // 候选网格：横向更密（标签横长），纵向留出图钉 + 标签的高度
    // 默认点位集中在地图安全区，给顶部导航、底部翻页和地名标签留出边距。
    // 作者手动坐标仍完全优先，只有没有坐标的地点才使用这里的排布。
    const cols = mode === "panorama" ? 5 : 4, rows = 4;
    const cand: { x: number; y: number }[] = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) cand.push({ x: 20 + (c / (cols - 1)) * 60, y: 25 + (r / (rows - 1)) * 50 });
    // 标签横向宽，横向距离按更小的权重计入，保证上下错开
    const gap = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot((a.x - b.x) * (mode === "panorama" ? 0.6 : 0.45), (a.y - b.y) * 1.4);
    for (const rid of ids) {
      let best = cand[0], bestD = -1;
      for (const p of cand) {
        const d = taken.length ? Math.min(...taken.map((t) => gap(p, t))) : 100 - Math.abs(p.x - 50);
        if (d > bestD) { bestD = d; best = p; }
      }
      placed[rid] = best;
      taken.push(best);
    }
    autoCache.set(key, placed);
  }
  return placed[id] ?? { x: 50, y: 50 };
}

/** 地点在地图上的实际位置：编辑坐标 → 手绘坐标 → 自动排布（与游玩时一致） */
export function spotPos(edits: MapEdits | undefined, id: string, mode: "panorama" | "single") {
  const e = edits?.[id];
  const d = getWorldMap().hotspots?.[mode]?.[id] ?? roomPin(id) ?? autoPos(id, mode);
  return { x: e?.x ?? d.x, y: e?.y ?? d.y };
}
