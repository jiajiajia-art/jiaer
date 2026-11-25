/**
 * 开局配偶 / 恋人绑定：创作者在建角字段、选项效果或人物线路人际里指定后，
 * 开局直接写入 sim.spouses / dating，不要求再走表白与婚礼流程。
 */
import type { GameState } from "../lib/types";
import { affinityCapOf, romanticCapOf } from "../worlds/star2005/content";
import { withPartner, weddingMinAffinity, type GameState as SimState } from "./logic";
import { blankRel } from "./relations";
import { maxSpouses } from "./worldRules";

export type StartBondIds = { spouses?: string[]; dating?: string[] };

/** 把开局绑定落到存档：相识、好感下限、恋爱确认、配偶栏与档案。 */
export function applyStartBonds(g: GameState, bonds: StartBondIds): GameState {
  const known = new Set(g.npcs.map((n) => n.id));
  const hero = g.sim.hero;
  const rawSpouses = [...new Set((bonds.spouses ?? []).filter((id) => known.has(id) && id !== hero))];
  const rawDating = [...new Set((bonds.dating ?? []).filter((id) => known.has(id) && id !== hero))];
  if (!rawSpouses.length && !rawDating.length) return g;

  const max = maxSpouses();
  // 功能注释：有婚姻制度才写入 spouses；自由伴侣世界把「配偶绑定」落成恋爱伴侣
  const spouseIds = max > 0 ? rawSpouses.slice(0, max) : [];
  const datingIds = [...new Set([...rawDating, ...rawSpouses])];

  let sim: SimState = {
    ...g.sim,
    rel: { ...g.sim.rel },
    relations: { ...(g.sim.relations ?? {}) },
    metPeople: [...(g.sim.metPeople ?? [])],
    spouses: [...(g.sim.spouses ?? [])],
    partners: [...(g.sim.partners ?? [])],
  };
  const minAff = weddingMinAffinity();

  for (const id of datingIds) {
    if (!sim.metPeople.includes(id)) sim.metPeople.push(id);
    const cap = affinityCapOf(id);
    const floor = spouseIds.includes(id) || rawSpouses.includes(id) ? minAff : Math.min(60, minAff);
    sim.rel[id] = Math.max(sim.rel[id] ?? 0, Math.min(cap, floor));
    const rx = sim.relations[id] ?? blankRel();
    const loveFloor = spouseIds.includes(id) || rawSpouses.includes(id) ? 50 : 30;
    sim.relations[id] = {
      ...rx,
      romantic: Math.max(rx.romantic ?? 0, Math.min(romanticCapOf(id), loveFloor)),
    };
    sim = withPartner(sim, id);
  }

  if (spouseIds.length) {
    sim.spouses = [...new Set([...(sim.spouses ?? []), ...spouseIds])].slice(0, max);
  }

  const nameOf = (id: string) => g.npcs.find((n) => n.id === id)?.name ?? id;
  const npcs = g.npcs.map((n) => {
    if (spouseIds.includes(n.id)) return { ...n, relation: n.relation?.trim() || "配偶" };
    if (rawSpouses.includes(n.id) && max <= 0) return { ...n, relation: n.relation?.trim() || "伴侣" };
    if (datingIds.includes(n.id) && !n.relation?.trim()) return { ...n, relation: "恋人" };
    return n;
  });

  const extra = [...(g.player.extra ?? [])];
  const put = (label: string, ids: string[]) => {
    if (!ids.length) return;
    const value = ids.map(nameOf).join("、");
    const i = extra.findIndex((e) => e.label === label);
    if (i >= 0) extra[i] = { label, value };
    else extra.push({ label, value });
  };
  if (spouseIds.length) put("配偶", spouseIds);
  else if (rawSpouses.length && max <= 0) put("伴侣", rawSpouses);

  return { ...g, sim, npcs, player: { ...g.player, extra } };
}