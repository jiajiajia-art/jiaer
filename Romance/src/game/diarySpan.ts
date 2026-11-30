/**
 * 推进手记 · 起止天序数
 * 功能注释：结算文案用游戏日历（sim.day，0 基生涯日）换算「第 N 天」；
 * 单日 / 跨月 / 多天推进都走同一套序数，不写日历月内日号，也不用 0 基 day 当展示终点。
 */

/** 功能注释：0 基生涯日 → 玩家可见的「第 N 天」（至少为 1） */
export function gameDayOrdinal(day: number): number {
  const n = Math.floor(Number(day) || 0);
  return Math.max(1, n + 1);
}

/**
 * 功能注释：推进前后 sim.day 生成手记时间行。
 * 例：day0→day1 →「第 1 天 → 第 2 天，共 1 天」；跨月仍按生涯序数递增。
 */
export function fmtAdvanceDaySpan(fromDay: number, toDay: number): string {
  const from = gameDayOrdinal(fromDay);
  const to = gameDayOrdinal(toDay);
  const rawFrom = Math.floor(Number(fromDay) || 0);
  const rawTo = Math.floor(Number(toDay) || 0);
  const n = Math.max(1, rawTo - rawFrom);
  return `第 ${from} 天 → 第 ${to} 天，共 ${n} 天`;
}
