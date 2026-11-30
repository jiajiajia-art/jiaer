/* 剧情初遇：本回合「初遇」标记的人物在回合落地后自动记入人脉（sim.metPeople）。
 * 仅在场漫游或正文点名、未构成初遇的不入册；同一 id 再次出现时 meetPerson 幂等，不重复计数。 */
import type { AIStep, GameState, Npc, Segment, Turn } from "../lib/types";
import { resolveSpeakerLabel } from "../lib/speakerLabel";

export type IntroState = "pending" | "skip" | "met" | "none";

const MAX_PER_TURN = 6;

/** 功能注释：与 family.FAMILY_NPC_IDS 同步；本地常量避免导入 family→world yaml 拖垮单测。 */
const FAMILY_NPC_IDS = ["family-father", "family-mother"] as const;

/**
 * 功能注释：结识态。未显式 pending/skip 且未入册 → none（禁止默认成 pending，否则全体未结识都挂「初遇」）。
 */
export const introState = (g: GameState, id: string): IntroState => {
  if ((g.sim?.metPeople ?? []).includes(id)) return "met";
  if (g.npcIntro?.[id] === "skip") return "skip";
  if (g.npcIntro?.[id] === "pending") return "pending";
  return "none";
};

/** 功能注释：按 id / 名字 / 别名在花名册定位（不依赖 npcIdentity，避免 registry 副作用）。 */
function findInRoster(npcs: readonly Npc[], id?: string, name?: string): Npc | undefined {
  if (id) {
    const byId = npcs.find((x) => x.id === id);
    if (byId) return byId;
  }
  const raw = String(name ?? "").trim();
  if (!raw) return undefined;
  const norm = (s: string) => s.replace(/[（(][^）)]*[）)]/g, "").replace(/[\s·・.,，。、"'“”‘’「」『』]/g, "").toLowerCase();
  const nn = norm(raw);
  return npcs.find((x) => norm(x.name) === nn || (x.aliases ?? []).some((a) => norm(a) === nn));
}

/** 功能注释：解析本回合 scene_cast / 说话人名字到花名册 id。 */
function resolvePresentId(npcs: GameState["npcs"], raw: string | undefined): string | undefined {
  const label = String(raw ?? "").trim();
  if (!label) return undefined;
  return resolveSpeakerLabel(label, npcs).npc?.id
    ?? findInRoster(npcs, label, label)?.id
    ?? findInRoster(npcs, undefined, label)?.id;
}

/**
 * 本回合的初遇人物：
 * - 新建档人物
 * - 第一次开口 / 有 interaction 的未结识人物
 * - scene_cast.present 中尚未结识的人物（场景当面初遇，如抵达走廊）
 * 暂不结识（skip）与已入册者不入列；仅正文点名、无 interaction / 未进 present 的不入册。
 */
function newcomersOf(prev: GameState, next: GameState, segments: Segment[], step?: AIStep | null): string[] {
  const before = new Map(prev.npcs.map((n) => [n.id, n]));
  const out: string[] = [];
  const add = (id?: string) => {
    if (!id || out.includes(id) || (FAMILY_NPC_IDS as readonly string[]).includes(id)) return;
    const st = introState(next, id);
    // 功能注释：已入册 / 玩家跳过不再入列；未结识即使曾有互动记录也允许补登（修「初遇未入人脉」）
    if (st === "met" || st === "skip") return;
    out.push(id);
  };
  for (const n of next.npcs) if (!before.has(n.id)) add(n.id);
  for (const s of segments) {
    if (s.kind === "dialogue") add(resolvePresentId(next.npcs, s.speaker));
  }
  // 只被提到、没有和主角打照面（无 interaction）的人不算初遇
  for (const nc of step?.npc_changes ?? []) {
    if (!nc || typeof nc !== "object" || typeof nc.interaction !== "string" || !nc.interaction.trim()) continue;
    add(resolvePresentId(
      next.npcs,
      typeof nc.name === "string" ? nc.name : undefined,
    ) ?? findInRoster(
      next.npcs,
      typeof nc.id === "string" ? nc.id : undefined,
      typeof nc.name === "string" ? nc.name : "",
    )?.id);
  }
  // 功能注释：场景 present = 当面初遇入册条件；已结识者 add 内幂等跳过
  for (const raw of step?.scene_cast?.present ?? []) {
    add(resolvePresentId(next.npcs, typeof raw === "string" ? raw : undefined));
  }
  return out.slice(0, MAX_PER_TURN);
}

/**
 * 功能注释：回合落地时调用——收集本回合初遇 id，立即 meetPerson 入册（按 id 去重），
 * 并返回名单供 Turn.newcomers / 变更条展示。禁止只标 pending 却不进 sim.metPeople。
 */
export function withNewcomers(prev: GameState, next: GameState, segments: Segment[], step?: AIStep | null): { g: GameState; ids: string[] } {
  const ids = newcomersOf(prev, next, segments, step);
  if (!ids.length) return { g: next, ids };
  let g = next;
  for (const id of ids) {
    g = meetPerson(g, id);
  }
  return { g, ids };
}

/* 名片挂在哪一回合：同一个人没处理就再次登场时，只在最近一次登场的回合底部出名片（turn.id → 人物 id） */
export function newcomerSlots(turns: readonly Turn[]): Map<string, string[]> {
  const slots = new Map<string, string[]>();
  const seen = new Set<string>();
  for (let i = turns.length - 1; i >= 0; i--) {
    const ids = (turns[i].newcomers ?? []).filter((id) => !seen.has(id));
    ids.forEach((id) => seen.add(id));
    if (ids.length) slots.set(turns[i].id, ids);
  }
  return slots;
}

/* 结识：记入已结识，清掉名片状态（重复调用无副作用；联系方式另走交换流程） */
export function meetPerson(g: GameState, id: string): GameState {
  const met = g.sim?.metPeople ?? [];
  const intro = { ...(g.npcIntro ?? {}) };
  delete intro[id];
  return { ...g, npcIntro: intro, sim: g.sim && !met.includes(id) ? { ...g.sim, metPeople: [...met, id] } : g.sim };
}

/* 暂不结识：不进人脉，之后再登场也不再弹名片（可随时改为结识） */
export function skipPerson(g: GameState, id: string): GameState {
  if (introState(g, id) === "met") return g;
  return { ...g, npcIntro: { ...(g.npcIntro ?? {}), [id]: "skip" } };
}

/** 清理已确认的旧版误建名单，只处理带有旧自动建档特征的人物。 */
export function cleanLegacyNpcArtifacts(g: GameState): GameState {
  const confirmedNames = new Set(["有事想", "一句", "没有", "只是需要一个由头", "你现在"]);
  const introIds = new Set(g.story.flatMap((turn) => turn.newcomers ?? []));
  const removed = new Set(g.npcs.filter((npc) => confirmedNames.has(npc.name)
    && npc.identity === "初次登场" && !npc.age && !npc.bio && introIds.has(npc.id)
    && /^(本回合在场$|与你说上了话：「|在场，穿着：)/.test(npc.interactions?.[0]?.text ?? "")
  ).map((npc) => npc.id));
  if (!removed.size) return g;

  const keepId = (id: string) => !removed.has(id);
  const keepEntries = <T,>(entries: Record<string, T>) =>
    Object.fromEntries(Object.entries(entries).filter(([id]) => keepId(id)));
  return {
    ...g,
    npcs: g.npcs.filter((npc) => keepId(npc.id)),
    npcIntro: g.npcIntro && keepEntries(g.npcIntro),
    looks: g.looks && keepEntries(g.looks),
    npcKb: g.npcKb && keepEntries(g.npcKb),
    story: g.story.map((turn) => turn.newcomers?.some((id) => removed.has(id))
      ? { ...turn, newcomers: turn.newcomers.filter(keepId) }
      : turn),
    sim: {
      ...g.sim,
      mobs: keepEntries(g.sim.mobs ?? {}),
      rel: keepEntries(g.sim.rel ?? {}),
      metPeople: (g.sim.metPeople ?? []).filter(keepId),
    },
  };
}
