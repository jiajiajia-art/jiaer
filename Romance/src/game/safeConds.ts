/**
 * 条件数组安全读取：AI/脏稿常缺 conds。
 * 编辑器④剧情挂载审计与条件行时，禁止对 undefined 读 .length（会崩页并被 ErrorBoundary 重挂到①基础）。
 * 本文件零依赖，便于 Node 单测直接 import。
 */

/** 功能注释：把可能缺失的条件列表收成数组；非数组一律空数组。 */
export function asCondList<T>(conds: T[] | null | undefined): T[] {
  return Array.isArray(conds) ? conds : [];
}

/**
 * 功能注释：条件是否已选齐目标（MOD / 势力 / 地点等）。
 * 未选完的脏条件不展示给玩家，也不参与判定，避免「[未选 MOD] 配置 未选=1」卡主线。
 */
export function condConfigured(c: {
  kind?: string;
  mod?: string;
  key?: string;
  id?: string;
  faction?: string;
  keys?: string[];
  date?: string;
  from?: string;
  to?: string;
}): boolean {
  switch (c.kind) {
    case "modVar":
    case "modCfg":
      return !!(String(c.mod ?? "").trim() && String(c.key ?? "").trim());
    case "modCond":
      return !!(String(c.mod ?? "").trim() && String(c.id ?? "").trim());
    case "stat":
    case "metric":
    case "rel":
    case "location":
    case "item":
    case "event":
    case "flag":
    case "quest":
    case "side":
    case "faction":
    case "visited":
    case "memory":
    case "flagSet":
      return !!String(c.key ?? "").trim();
    case "npcFaction":
    case "factionTerritory":
      return !!String(c.faction ?? "").trim();
    case "relSet":
      return (c.keys ?? []).some((k) => String(k ?? "").trim());
    case "date":
      return !!String(c.date ?? "").trim();
    case "clock":
      return !!(String(c.from ?? "").trim() && String(c.to ?? "").trim());
    case "time":
    case "group":
      return true;
    default:
      return true;
  }
}

/** 功能注释：只保留已选齐的条件，供任务页展示 / 判定共用 */
export function configuredConds<T extends { kind?: string }>(conds: T[] | null | undefined): T[] {
  return asCondList(conds).filter((c) => condConfigured(c));
}

/** 功能注释：递归丢掉空括号子组（脏稿/AI 常留下无子条件的 group）；编辑提交时清掉，避免无用提醒。 */
export function pruneEmptyCondGroups<T extends { kind?: string; conds?: T[] | null }>(conds: T[] | null | undefined): T[] {
  return asCondList(conds).flatMap((c) => {
    if (c?.kind !== "group") return [c];
    const nested = pruneEmptyCondGroups(c.conds);
    if (!nested.length) return [];
    return [{ ...c, conds: nested }];
  });
}

/** 功能注释：条件组列表；组内 conds 缺失时按空组处理。 */
export function asCondGroups<T extends { conds?: unknown }>(
  groups: T[] | null | undefined,
): Array<T & { conds: unknown[] }> {
  return (Array.isArray(groups) ? groups : []).map((g) => ({
    ...g,
    conds: asCondList(g?.conds as unknown[]),
  }));
}

/**
 * 功能注释：复现「旧代码直读 .conds.length」会炸、新代码不炸。
 * 单测用，禁止在生产路径调用旧写法。
 */
export function wouldThrowOnMissingCondsLength(row: { conds?: unknown } | null | undefined): boolean {
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    void (row as any).conds.length;
    return false;
  } catch {
    return true;
  }
}
