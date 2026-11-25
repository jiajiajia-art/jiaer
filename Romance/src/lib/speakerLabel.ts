/**
 * 功能注释：对白气泡展示姓名——别名/昵称解析成档案全名（姓+名）。
 * 独立于 npcIdentity，避免单测拖入 mods/registry。
 */
import type { Npc } from "./types";

function norm(name: string | undefined): string {
  return (name ?? "").replace(/[（(][^）)]*[）)]/g, "").replace(/[\s·・.,，。、"'“”‘’「」『』]/g, "").toLowerCase();
}

/** 功能注释：名字后粘神态（乔嫂一愣 / 苏晴笑道），非「名（动作）」括注形式 */
const STUCK_ACTION = /^(一[愣怔惊喜怒笑哭叹顿]|[笑哭怒叹]道|[说问答叫喊]道|[低轻冷淡慢急]声)$/;

/**
 * 功能注释：拆开「乔嫂一愣」→ 乔嫂 + 一愣；拆不开则原样返回。
 */
export function splitSpeakerAction(raw: string): { name: string; action?: string } {
  const who = (raw ?? "").trim();
  if (who.length < 3) return { name: who };
  const m = who.match(/^(.{2,}?)(一[愣怔惊喜怒笑哭叹顿]|[笑哭怒叹]道|[说问答叫喊]道|[低轻冷淡慢急]声)$/);
  if (!m || m[1].length < 2) return { name: who };
  return { name: m[1], action: m[2] };
}

function findByNameOrAlias(npcs: Npc[], name: string): Npc | undefined {
  const nn = norm(name);
  if (!nn) return undefined;
  const exact = npcs.find((x) => norm(x.name) === nn || (x.aliases ?? []).some((a) => norm(a) === nn));
  if (exact) return exact;

  // 功能注释：先剥粘连神态再精确匹配（旧档「乔嫂一愣」也能对上头像）
  const stripped = splitSpeakerAction(name).name;
  if (stripped !== name) {
    const sn = norm(stripped);
    const hit = npcs.find((x) => norm(x.name) === sn || (x.aliases ?? []).some((a) => norm(a) === sn));
    if (hit) return hit;
  }

  // 功能注释：说话人以档案名/别名为前缀，且后缀像神态时，取最长匹配
  let best: Npc | undefined;
  let bestLen = 0;
  for (const x of npcs) {
    for (const label of [x.name, ...(x.aliases ?? [])]) {
      const c = norm(label);
      if (c.length < 2 || !nn.startsWith(c) || c.length <= bestLen) continue;
      const rest = nn.slice(c.length);
      if (!rest || STUCK_ACTION.test(rest)) {
        best = x;
        bestLen = c.length;
      }
    }
  }
  return best;
}

/**
 * 功能注释：说话人展示标签。主角回落主角名；NPC 别名回落档案 name（应含姓+名）。
 */
export function resolveSpeakerLabel(
  speaker: string,
  npcs: Npc[],
  playerName?: string,
): { label: string; npc?: Npc; me: boolean } {
  const raw = (speaker ?? "").trim();
  if (!raw) return { label: "", me: false };
  const cleaned = splitSpeakerAction(raw).name;
  if (playerName && (norm(raw) === norm(playerName) || norm(cleaned) === norm(playerName))) {
    return { label: playerName, me: true };
  }
  const npc = findByNameOrAlias(npcs, raw);
  if (npc?.name?.trim()) return { label: npc.name.trim(), npc, me: false };
  return { label: cleaned || raw, me: false };
}

export function sameSpeakerLabel(a: string, b: string, npcs: Npc[], playerName?: string): boolean {
  const la = resolveSpeakerLabel(a, npcs, playerName).label;
  const lb = resolveSpeakerLabel(b, npcs, playerName).label;
  return !!la && norm(la) === norm(lb);
}
