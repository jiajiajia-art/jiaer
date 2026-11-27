/**
 * 功能注释：开局时 NPC 对「玩家主角」的友好 / 爱慕初值。
 * 正式字段为 PersonContent.init / initRomantic；旧稿与 AI 常把同一意图写进 affTo，
 * 目标 id 为 player / __player__ / 主角 / 玩家——与对其他 NPC 的情感分开解析，避免正式游玩仍显示 0。
 */

export const PLAYER_AFF_TARGET_IDS = new Set(["player", "__player__", "主角", "玩家"]);

export type NpcTowardPlayerSeed = {
  /** 友好（-100~100），对应 sim.rel */
  friendship: number;
  /** 爱慕（0~100），对应 sim.relations.romantic */
  romantic: number;
};

type AffRow = { id?: unknown; value?: unknown; romantic?: unknown };
type TowardPlayerSource = {
  init?: unknown;
  initRomantic?: unknown;
  affTo?: AffRow[] | null;
};

const clampInt = (raw: unknown, lo: number, hi: number, fallback: number): number => {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(lo, Math.min(hi, Math.round(n)));
};

/** 功能注释：从 affTo 里找出「对玩家」那一行（作者/AI 常用 id=player） */
export function findAffToPlayerRow(affTo: AffRow[] | null | undefined): AffRow | undefined {
  if (!Array.isArray(affTo)) return undefined;
  return affTo.find((row) => {
    const id = typeof row?.id === "string" ? row.id.trim() : "";
    return !!id && PLAYER_AFF_TARGET_IDS.has(id);
  });
}

/**
 * 功能注释：解析 NPC 对玩家的开局友好与爱慕。
 * 优先 init / initRomantic；缺省时回落 affTo→player 行，保证已发布作品里「对 player」配置能进正式局。
 */
export function resolveNpcTowardPlayer(person: TowardPlayerSource | null | undefined): NpcTowardPlayerSeed {
  const row = findAffToPlayerRow(person?.affTo);
  const hasInit = person?.init !== undefined && person?.init !== null && person?.init !== "";
  const hasInitRom =
    person?.initRomantic !== undefined && person?.initRomantic !== null && person?.initRomantic !== "";
  const friendship = hasInit
    ? clampInt(person!.init, -100, 100, 0)
    : row
      ? clampInt(row.value, -100, 100, 0)
      : 0;
  const romantic = hasInitRom
    ? clampInt(person!.initRomantic, 0, 100, 0)
    : row && row.romantic !== undefined && row.romantic !== null && row.romantic !== ""
      ? clampInt(row.romantic, 0, 100, 0)
      : 0;
  return { friendship, romantic };
}

/**
 * 功能注释：编辑器保存前把 affTo 里对玩家的行折叠进 init / initRomantic，并剔出 affTo，
 * 避免「对其他人物」列表继续显示伪目标 player，正式开局仍读同一套初值。
 */
export function foldPlayerAffToIntoInit<T extends TowardPlayerSource>(person: T): T {
  const list = Array.isArray(person.affTo) ? person.affTo : [];
  if (!list.length) return person;
  const kept: AffRow[] = [];
  let playerRow: AffRow | undefined;
  for (const row of list) {
    const id = typeof row?.id === "string" ? row.id.trim() : "";
    if (id && PLAYER_AFF_TARGET_IDS.has(id)) {
      if (!playerRow) playerRow = row;
      continue;
    }
    kept.push(row);
  }
  if (!playerRow) return person;
  const next: TowardPlayerSource = { ...person };
  if (next.init === undefined || next.init === null || next.init === "") {
    next.init = clampInt(playerRow.value, -100, 100, 0);
  }
  if (next.initRomantic === undefined || next.initRomantic === null || next.initRomantic === "") {
    if (playerRow.romantic !== undefined && playerRow.romantic !== null && playerRow.romantic !== "") {
      next.initRomantic = clampInt(playerRow.romantic, 0, 100, 0);
    }
  }
  next.affTo = kept.length ? (kept as T["affTo"]) : undefined;
  return next as T;
}
