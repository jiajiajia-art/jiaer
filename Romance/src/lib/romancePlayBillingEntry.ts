/**
 * 功能注释：剧本游玩入口计费分流（与后端 playBilling 按 scene 分支对齐）。
 * - 作品详情正式进局（play=1，无 testMode）→ play_* → KK 币
 * - 创作台/编辑器测试（testMode=creator，或未带 play 的作者预览）→ create_* → 织梦豆
 * 作品已发布也不改变测试入口币种：看本次 URL 入口，不看上架状态。
 */

/** 功能注释：创作台测玩 URL 标记；与 CustomIF / Galgame 的 testMode=creator 一致 */
export const ROMANCE_CREATOR_TEST_MODE = "creator";

/** 功能注释：测玩本地/云存档命名空间后缀，与正式玩家档隔离 */
export const ROMANCE_CREATOR_TEST_SAVE_SUFFIX = "__creator_test";

/** 功能注释：当前页是否创作台/测试会话（含「测试内继续体验」） */
export function isRomanceCreatorTestEntry(
  search = typeof location !== "undefined" ? location.search : "",
): boolean {
  const q = new URLSearchParams(search);
  return q.get("testMode") === ROMANCE_CREATOR_TEST_MODE;
}

/**
 * 功能注释：进局存档命名空间。
 * 创作台测玩用独立后缀，避免覆盖玩家正式档；题材/API 仍用原始 fileId。
 */
export function resolveRomancePlayStorageGameId(
  fileId: string,
  search = typeof location !== "undefined" ? location.search : "",
): string {
  const id = String(fileId || "").trim();
  if (!id) return "local";
  if (isRomanceCreatorTestEntry(search)) return `${id}${ROMANCE_CREATOR_TEST_SAVE_SUFFIX}`;
  return id;
}

/** 功能注释：拼测玩 query；正式详情页路径不要调用 */
export function appendRomanceCreatorTestQuery(path: string): string {
  const raw = String(path || "");
  if (!raw) return `?testMode=${ROMANCE_CREATOR_TEST_MODE}`;
  if (/[?&]testMode=/.test(raw)) return raw;
  return raw.includes("?") ? `${raw}&testMode=${ROMANCE_CREATOR_TEST_MODE}` : `${raw}?testMode=${ROMANCE_CREATOR_TEST_MODE}`;
}
