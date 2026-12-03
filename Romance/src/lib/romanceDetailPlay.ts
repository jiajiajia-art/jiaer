/**
 * 功能注释：作品详情页 ↔ 剧本游玩进局约定。
 * - 有档：详情「继续游戏 / 开始新游戏」先弹本地·云存档选择，写入 handoff 后再进局
 * - 无档：「开始游戏」同样在详情选开局存档位
 * - continue=1 / new=1：进局侧消费 handoff；缺失时兜底再弹选档，不再展示「选择开局方式」
 * 详情页存档探测见 src/utils/romanceDetailSaves.ts（避免主包 tsc 拉进 Romance）。
 */

export type RomancePlayIntent = "play" | "continue" | "new";

/** 功能注释：拼装正式游玩 URL；intent 决定进局后是否弹出读档 */
export function buildRomancePlayPath(
  fileId: string,
  intent: RomancePlayIntent = "play",
): string {
  const id = String(fileId || "").trim();
  // 功能注释：与 creatorContinuePlay 一致，fileId 用 encodeURIComponent
  let path = `/romance/?play=1&fileId=${encodeURIComponent(id)}`;
  if (intent === "continue") path += "&continue=1";
  if (intent === "new") path += "&new=1";
  return path;
}

/** 功能注释：从 query 解析进局意图（continue / new / 默认 play） */
export function parseRomancePlayIntent(
  search = typeof location !== "undefined" ? location.search : "",
): RomancePlayIntent {
  const q = new URLSearchParams(search);
  if (q.get("continue") === "1") return "continue";
  if (q.get("new") === "1") return "new";
  return "play";
}
