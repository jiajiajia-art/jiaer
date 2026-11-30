/**
 * 功能注释：开局时 NPC 对「玩家主角」的友好 / 爱慕初值。
 * 正式字段为 PersonContent.init / initRomantic；旧稿与 AI 常把同一意图写进 affTo，
 * 目标 id 为 player / __player__ / 主角 / 玩家，或人物线路预设主角 id（如 claire-eld）、
 * 以及指向「角色库里不存在的 id」的孤儿行——与对其他 NPC 的情感分开解析。
 */

export const PLAYER_AFF_TARGET_IDS = new Set(["player", "__player__", "主角", "玩家"]);

/** 功能注释：写入 / 折叠时统一用的规范 id，编辑器下拉选「主角」也用它 */
export const CANONICAL_PLAYER_AFF_ID = "player";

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

function trimId(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * 功能注释：汇总「对主角」的目标 id 集合。
 * 含固定别名、人物线路 hero、以及 affTo 里指向不在角色库中的孤儿 id（AI 常把预设主角写成 claire-eld）。
 */
export function collectProtagonistAffTargetIds(input: {
  paths?: Array<{ hero?: unknown } | null | undefined> | null;
  npcs?: Array<{ id?: unknown; affTo?: AffRow[] | null } | null | undefined> | null;
}): Set<string> {
  const ids = new Set<string>(PLAYER_AFF_TARGET_IDS);
  for (const p of Array.isArray(input.paths) ? input.paths : []) {
    const hero = trimId(p?.hero);
    if (hero) ids.add(hero);
  }
  const npcIds = new Set<string>();
  for (const n of Array.isArray(input.npcs) ? input.npcs : []) {
    const id = trimId(n?.id);
    if (id) npcIds.add(id);
  }
  for (const n of Array.isArray(input.npcs) ? input.npcs : []) {
    for (const row of Array.isArray(n?.affTo) ? n!.affTo! : []) {
      const tid = trimId(row?.id);
      if (tid && !npcIds.has(tid)) ids.add(tid);
    }
  }
  return ids;
}

/** 功能注释：主角展示名——优先线路预设人物姓名，否则建角默认名，再否则「主角」 */
export function resolveProtagonistDisplayName(input: {
  paths?: Array<{ hero?: unknown } | null | undefined> | null;
  npcs?: Array<{ id?: unknown; name?: unknown } | null | undefined> | null;
  creationName?: unknown;
}): string {
  const npcs = Array.isArray(input.npcs) ? input.npcs : [];
  for (const p of Array.isArray(input.paths) ? input.paths : []) {
    const hero = trimId(p?.hero);
    if (!hero) continue;
    const hit = npcs.find((n) => trimId(n?.id) === hero);
    const name = typeof hit?.name === "string" ? hit.name.trim() : "";
    if (name) return name;
  }
  const fromCreation = typeof input.creationName === "string" ? input.creationName.trim() : "";
  if (fromCreation) return fromCreation;
  return "主角";
}

/** 功能注释：下拉 / 标签文案「姓名（主角）」；主角改名后只改展示，已存数值不动 */
export function protagonistAffOptionLabel(displayName: string): string {
  const name = displayName.trim() || "主角";
  return name === "主角" ? "主角" : `${name}（主角）`;
}

export function isProtagonistAffTargetId(
  id: unknown,
  targetIds: ReadonlySet<string> = PLAYER_AFF_TARGET_IDS,
): boolean {
  const tid = trimId(id);
  return !!tid && targetIds.has(tid);
}

/** 功能注释：从 affTo 里找出「对玩家/主角」那一行 */
export function findAffToPlayerRow(
  affTo: AffRow[] | null | undefined,
  targetIds: ReadonlySet<string> = PLAYER_AFF_TARGET_IDS,
): AffRow | undefined {
  if (!Array.isArray(affTo)) return undefined;
  return affTo.find((row) => isProtagonistAffTargetId(row?.id, targetIds));
}

/**
 * 功能注释：解析 NPC 对玩家的开局友好与爱慕。
 * 优先 init / initRomantic；缺省时回落 affTo→主角目标行。
 */
export function resolveNpcTowardPlayer(
  person: TowardPlayerSource | null | undefined,
  targetIds: ReadonlySet<string> = PLAYER_AFF_TARGET_IDS,
): NpcTowardPlayerSeed {
  const row = findAffToPlayerRow(person?.affTo, targetIds);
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
 * 功能注释：编辑器保存前把 affTo 里对主角的行折叠进 init / initRomantic，并剔出 affTo，
 * 避免列表继续显示 claire-eld 等内部标识；正式开局仍读同一套初值。
 */
export function foldPlayerAffToIntoInit<T extends TowardPlayerSource>(
  person: T,
  targetIds: ReadonlySet<string> = PLAYER_AFF_TARGET_IDS,
): T {
  const list = Array.isArray(person.affTo) ? person.affTo : [];
  if (!list.length) return person;
  const kept: AffRow[] = [];
  let playerRow: AffRow | undefined;
  for (const row of list) {
    if (isProtagonistAffTargetId(row?.id, targetIds)) {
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

/** 功能注释：从 creation.builtin.name 抽出默认主角名（兼容字符串与 {value}） */
export function readCreationProtagonistName(creation: unknown): string {
  if (!creation || typeof creation !== "object") return "";
  const builtin = (creation as { builtin?: unknown }).builtin;
  if (!builtin || typeof builtin !== "object") return "";
  const name = (builtin as { name?: unknown }).name;
  if (typeof name === "string") return name.trim();
  if (name && typeof name === "object") {
    const value = (name as { value?: unknown }).value;
    if (typeof value === "string") return value.trim();
  }
  return "";
}
