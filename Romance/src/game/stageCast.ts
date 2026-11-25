/* 本回合出场 / 离场：优先用 AI 的 scene_cast，缺省时用台词与正文启发式兜底。 */
import type { Npc, Segment } from "../lib/types";
import { findNpc } from "../lib/npcIdentity";
import { resolveSpeakerLabel } from "../lib/speakerLabel";

function turnHay(segments: Segment[]): string {
  return segments
    .map((sg) => (sg.kind === "dialogue" ? `${sg.speaker}${sg.text}` : sg.text))
    .join("\n");
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function namesToIds(names: readonly string[] | undefined, npcs: readonly Npc[], exclude: Set<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of names ?? []) {
    // 功能注释：scene_cast 偶发粘神态名，先展示解析再精确查找
    const hit = resolveSpeakerLabel(raw, npcs as Npc[]).npc ?? findNpc(npcs as Npc[], undefined, raw);
    if (!hit || exclude.has(hit.id) || seen.has(hit.id)) continue;
    seen.add(hit.id);
    out.push(hit.id);
  }
  return out;
}

/** 功能注释：兜底——台词说话人 + npc_changes（不含旁白「谈到」） */
export function stageNpcIdsFromTurn(
  segments: Segment[],
  npcs: readonly Npc[],
  opts: { changeIds?: readonly string[]; excludeIds?: readonly string[] } = {},
): string[] {
  const exclude = new Set(opts.excludeIds ?? []);
  const out = new Set<string>();
  const add = (id?: string) => {
    if (!id || exclude.has(id)) return;
    out.add(id);
  };
  for (const id of opts.changeIds ?? []) add(id);
  for (const sg of segments) {
    // 功能注释：说话人可能粘神态（乔嫂一愣），用展示解析对齐档案
    if (sg.kind === "dialogue") add(resolveSpeakerLabel(sg.speaker, npcs as Npc[]).npc?.id);
  }
  return [...out];
}

const ALONE_RE = /只剩(?:下)?你|只余你一人|只余下你|屋里只剩|房里只剩|房中只剩|暖阁里只剩|堂中只剩|屋内只剩|独留你|只剩一人|空无一人|四下无人/;

/** 功能注释：兜底——正文写明离开 / 独坐 */
export function departedNpcIdsFromTurn(
  segments: Segment[],
  npcs: readonly Npc[],
  presentIds: readonly string[],
): string[] {
  if (!presentIds.length) return [];
  const hay = turnHay(segments);
  if (!hay) return [];
  if (ALONE_RE.test(hay)) return [...presentIds];

  const out = new Set<string>();
  for (const id of presentIds) {
    const npc = (npcs as Npc[]).find((n) => n.id === id);
    if (!npc) continue;
    const labels = [npc.name, ...(npc.aliases ?? [])].map((x) => String(x || "").trim()).filter((x) => x.length >= 2);
    for (const label of labels) {
      const re = new RegExp(
        `${escapeRe(label)}(?:便|就|已|这才|于是)?(?:起身|转身)?(?:走了|离开了|离开|退了出去|退了下去|退下了|退下|离去了|离去|出门去了|出去了|去了)`,
      );
      if (re.test(hay)) {
        out.add(id);
        break;
      }
    }
  }
  return [...out];
}

export type SceneCastResolved = {
  present: string[];
  left: string[];
  /** true = 本回合 JSON 带了 scene_cast */
  fromAi: boolean;
};

/** 功能注释：合并 AI scene_cast 与兜底解析；left 优先于 present */
export function resolveSceneCast(
  segments: Segment[],
  npcs: readonly Npc[],
  opts: {
    sceneCast?: { present?: string[]; left?: string[] } | null;
    changeIds?: readonly string[];
    excludeIds?: readonly string[];
    presentBefore?: readonly string[];
  } = {},
): SceneCastResolved {
  const exclude = new Set(opts.excludeIds ?? []);
  const sc = opts.sceneCast;
  const fromAi = !!(sc && (Array.isArray(sc.present) || Array.isArray(sc.left)));

  if (fromAi) {
    const left = namesToIds(sc!.left, npcs, exclude);
    const leftSet = new Set(left);
    const present = namesToIds(sc!.present, npcs, exclude).filter((id) => !leftSet.has(id));
    // 台词说话人若 AI 漏写 present，仍补上（除非已在 left）
    for (const id of stageNpcIdsFromTurn(segments, npcs, { changeIds: opts.changeIds, excludeIds: opts.excludeIds })) {
      if (!leftSet.has(id) && !present.includes(id)) present.push(id);
    }
    return { present, left, fromAi: true };
  }

  const present = stageNpcIdsFromTurn(segments, npcs, { changeIds: opts.changeIds, excludeIds: opts.excludeIds });
  const left = departedNpcIdsFromTurn(segments, npcs, opts.presentBefore ?? []);
  const leftSet = new Set(left);
  return {
    present: present.filter((id) => !leftSet.has(id)),
    left,
    fromAi: false,
  };
}

/** 功能注释：说话人是否对应该 NPC（真名 / 别名 / 粘连神态） */
export function speakerMatchesNpc(speaker: string, npc: Npc): boolean {
  return resolveSpeakerLabel(speaker, [npc]).npc?.id === npc.id;
}