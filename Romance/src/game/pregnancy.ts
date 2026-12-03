import { affinityCapOf } from "../worlds/star2005/content";
/* ═══ 生育系统：隐藏世界数值「生育率」→ 亲密受孕判定 → 孕期 → 分娩与子女 ═══
 * 孕育参数由引擎写死，编辑器不开放；谁能怀、冠姓仍走「世界规则」。
 * 主角与符合生育制度的 NPC 均可受孕；NPC 自知后若好感≥90，由代码排队「下一回合孕讯」交 AI 融入。 */
import type { GameState as SimState } from "./logic";
import { ruleOf } from "./worldRules";
import { feature } from "../mods/registry";

/* —— 引擎固定孕育参数（不开放创作者/玩家配置）—— */
export const GESTATION_DAYS_DEFAULT = 300; // 怀胎十月（每月 30 天），第十月必定出生
export const GESTATION_DAYS = GESTATION_DAYS_DEFAULT;
const BASE_CHANCE_PCT = 25; // 基础受孕率 %（再 × 生育率/100）
const MAX_CHANCE_PCT = 50; // 单次受孕上限 %
const STRESS_FROM = 50; // 压力超过此值降低受孕
const REVEAL_MIN = 30; // 最早第几天察觉（约第二个月）
const REVEAL_MAX = 45;
const FERTILITY_MIN = 20; // 开局隐藏生育率随机下限
const FERTILITY_MAX = 80;
const BIRTH_STRESS = 10; // 分娩带来的压力
const CHILD_GIVEN = ["安", "念", "朝", "知夏", "星禾", "以宁", "予安", "清和", "言蹊", "思远", "小满", "一诺"];

export const gestationDays = (): number => GESTATION_DAYS_DEFAULT;

export type Pregnancy = { fatherId: string; fatherName: string; partnerGender?: "男" | "女"; startDay: number; known: boolean; knownDay?: number; revealDay: number };
/** 功能注释：NPC 孕期；toldPlayer=已排队/已告知主角（好感≥90 时由代码 roll，再进 pendingCues） */
export type NpcPregnancy = {
  npcId: string;
  npcName: string;
  bearerGender?: "男" | "女";
  otherId: string;
  otherName: string;
  otherGender?: "男" | "女";
  startDay: number;
  known: boolean;
  knownDay?: number;
  revealDay: number;
  toldPlayer: boolean;
};
export type Child = { id: string; name: string; fatherId: string; fatherName?: string; birthDay: number; gender: "男" | "女"; npcId?: string; legit?: boolean /* 出生时双亲是否已婚 */; bearerId?: string /* 生育方：缺省=主角，否则为 NPC id */; constitution?: "健康" | "偏弱"; temperament?: "安静" | "活泼" | "敏感" | "坚韧" };

/** 功能注释：NPC 自知怀孕后，好感≥此值才有概率在下一回合亲口告知主角 */
export const NPC_TELL_AFFINITY = 90;
/** 功能注释：满足好感门槛后，每日结算时排队「下一回合孕讯」的概率 */
export const NPC_TELL_CHANCE = 0.4;

export const rollFertility = (): number =>
  FERTILITY_MIN + Math.floor(Math.random() * (FERTILITY_MAX - FERTILITY_MIN + 1));

const revealSpan = (): { lo: number; hi: number } => ({ lo: REVEAL_MIN, hi: REVEAL_MAX });

/* 旧档补齐（防御性） */
export function ensureFertility<T extends Partial<SimState>>(s: T): T {
  return {
    ...s,
    fertility: typeof s.fertility === "number" && Number.isFinite(s.fertility) ? Math.max(0, Math.min(100, s.fertility)) : rollFertility(),
    pregnancy: s.pregnancy && typeof s.pregnancy.startDay === "number" ? { ...s.pregnancy, revealDay: s.pregnancy.revealDay ?? 30 } : null,
    npcPregnancies: Array.isArray(s.npcPregnancies) ? s.npcPregnancies : [],
    children: Array.isArray(s.children) ? s.children : [],
  };
}

/* 世界规则·生育制度：该性别能否怀孕 */
export const canConceive = (gender: string | undefined): boolean => {
  const male = /男/.test(gender ?? "女");
  const r = ruleOf("birth");
  return r === "both" ? true : r === "male" ? male : !male;
};
export const birthRuleLabel = (): string => ({ female: "女子生育", male: "男子生育", both: "男女皆可生育" }[ruleOf("birth")] ?? "女子生育");

const NEW_SUR = ["云", "星", "岚", "晏", "辰", "汐", "棠", "霁"];
/* 世界规则·冠姓权：bearer=生育方，partner=另一方 */
export function childSurname(bearerName: string, bearerGender: string | undefined, partnerName: string, partnerGender?: string): string {
  const bs = bearerName.slice(0, 1), ps = partnerName.slice(0, 1) || bs;
  const bMale = /男/.test(bearerGender ?? "女"), pMale = partnerGender ? /男/.test(partnerGender) : !bMale;
  switch (ruleOf("surname")) {
    case "mother": return !bMale ? bs : !pMale ? ps : bs;
    case "either": return Math.random() < 0.5 ? bs : ps;
    case "new": return NEW_SUR[Math.floor(Math.random() * NEW_SUR.length)];
    default: return bMale ? (pMale ? ps : bs) : pMale ? ps : bs;
  }
}

/* 受孕概率：生育率/100 × 基础受孕率，高压降低，不超过上限 */
export function conceptionChance(s: SimState): number {
  const base = ((s.fertility ?? 50) / 100) * (BASE_CHANCE_PCT / 100);
  const stressMul = 1 - Math.max(0, (s.stress ?? 0) - STRESS_FROM) / 100;
  return Math.max(0, Math.min(MAX_CHANCE_PCT / 100, base * stressMul));
}

const pickRevealDay = (rnd = Math.random()): number => {
  const { lo, hi } = revealSpan();
  return lo + Math.floor(rnd * (hi - lo + 1));
};

const childGiven = (): string => CHILD_GIVEN[Math.floor(Math.random() * CHILD_GIVEN.length)];

/* 一次亲密：主角侧受孕（结果隐藏） */
export function rollIntimacy(s: SimState, fatherId: string, fatherName: string, gender: string | undefined, rnd = Math.random(), partnerGender?: string): { next: SimState; conceived: boolean } {
  if (!feature("pregnancy") || !canConceive(gender) || s.pregnancy) return { next: s, conceived: false };
  if (rnd >= conceptionChance(s)) return { next: s, conceived: false };
  const pg = partnerGender === "男" || partnerGender === "女" ? partnerGender : undefined;
  return { next: { ...s, pregnancy: { fatherId, fatherName, partnerGender: pg, startDay: s.day, known: false, revealDay: pickRevealDay() } }, conceived: true };
}

/** 功能注释：亲密后同时判定双方——谁能怀由生育制度决定；双方结果均隐藏 */
export function rollIntimatePair(
  s0: SimState,
  partnerId: string,
  partnerName: string,
  playerGender: string | undefined,
  partnerGender: string | undefined,
  playerName: string,
  rndPlayer = Math.random(),
  rndNpc = Math.random(),
): { next: SimState; playerConceived: boolean; npcConceived: boolean } {
  let s = ensureFertility(s0);
  const player = rollIntimacy(s, partnerId, partnerName, playerGender, rndPlayer, partnerGender);
  s = player.next;
  let npcConceived = false;
  if (feature("pregnancy") && canConceive(partnerGender) && !(s.npcPregnancies ?? []).some((p) => p.npcId === partnerId)) {
    if (rndNpc < conceptionChance(s)) {
      const entry: NpcPregnancy = {
        npcId: partnerId,
        npcName: partnerName,
        bearerGender: partnerGender === "男" || partnerGender === "女" ? partnerGender : undefined,
        otherId: "player",
        otherName: playerName,
        otherGender: playerGender === "男" || playerGender === "女" ? playerGender : undefined,
        startDay: s.day,
        known: false,
        revealDay: pickRevealDay(),
        toldPlayer: false,
      };
      s = { ...s, npcPregnancies: [...(s.npcPregnancies ?? []), entry] };
      npcConceived = true;
    }
  }
  return { next: s, playerConceived: player.conceived, npcConceived };
}

export const pregWeeks = (s: SimState): number => (s.pregnancy ? Math.floor((s.day - s.pregnancy.startDay) / 7) : 0);
export const dueDay = (s: SimState): number => (s.pregnancy ? s.pregnancy.startDay + gestationDays() : 0);

const makeChild = (
  s: SimState,
  opts: { bearerName: string; bearerGender?: string; bearerId?: string; otherId: string; otherName: string; otherGender?: "男" | "女"; legit: boolean },
): Child => {
  const gender: "男" | "女" = Math.random() < 0.5 ? "男" : "女";
  const constitution: Child["constitution"] = Math.random() < 0.88 ? "健康" : "偏弱";
  const temperament = (["安静", "活泼", "敏感", "坚韧"] as const)[Math.floor(Math.random() * 4)];
  const sur = childSurname(opts.bearerName, opts.bearerGender, opts.otherName, opts.otherGender);
  return {
    id: `child-${s.day}-${Math.floor(Math.random() * 1e6)}`,
    name: sur + childGiven(),
    fatherId: opts.otherId,
    fatherName: opts.otherName,
    birthDay: s.day,
    gender,
    legit: opts.legit,
    bearerId: opts.bearerId,
    constitution,
    temperament,
  };
};

/* 每日推进：主角孕期 + NPC 孕期；NPC 好感≥90 时可能排队下一回合孕讯（cues） */
export function tickPregnancy(s: SimState, motherName: string, bearerGender?: string): { next: SimState; notes: string[]; cues: string[]; born?: Child } {
  const notes: string[] = [];
  const cues: string[] = [];
  let n: SimState = s;
  let born: Child | undefined;
  const gest = gestationDays();

  const p = n.pregnancy;
  if (p) {
    const age = n.day - p.startDay;
    if (!p.known && age >= p.revealDay && age < gest) {
      n = { ...n, pregnancy: { ...p, known: true, knownDay: n.day } };
      const month = Math.floor(age / 30) + 1;
      notes.push(
        `【身体异样】进入孕期第 ${month} 个月前后，晨起反胃、嗜睡乏力……验孕结果确认：你怀孕了（约 ${Math.floor(age / 7)} 周，孩子另一亲是${p.fatherName}）。`,
      );
    }
    if (age >= gest) {
      const child = makeChild(n, {
        bearerName: motherName,
        bearerGender,
        otherId: p.fatherId,
        otherName: p.fatherName,
        otherGender: p.partnerGender,
        legit: !!p.fatherId && !!n.spouses?.includes(p.fatherId),
      });
      const rel = { ...n.rel };
      if (p.fatherId) rel[p.fatherId] = Math.min(affinityCapOf(p.fatherId), (rel[p.fatherId] ?? 0) + 15);
      n = { ...n, pregnancy: null, children: [...(n.children ?? []), child], rel, stress: Math.min(100, n.stress + BIRTH_STRESS), energy: Math.min(n.energy, 30) };
      notes.push(`【新生命】历经${gest === GESTATION_DAYS_DEFAULT ? "十月怀胎，第十月必定出生" : `约 ${Math.round(gest / 30)} 个月的孕期`}，你平安诞下一名${child.gender === "男" ? "男婴" : "女婴"}。姓名「${child.name}」，${child.constitution}，性格倾向${child.temperament}。出生第 ${child.birthDay} 天，${child.legit ? "婚生" : "非婚生"}，另一位亲人是${p.fatherName}。依冠姓权随「${child.name.slice(0, 1)}」姓，孩子已加入人脉与通讯录。`);
      born = child;
    } else if (n.pregnancy?.known) {
      const late = age > gest * 0.65, mid = age > gest * 0.28;
      const cap = late ? 60 : mid ? 80 : 90;
      n = { ...n, energy: Math.min(n.energy, cap), stress: Math.min(100, n.stress + (late ? 1 : 0)) };
    }
  }

  // —— NPC 孕期：自知 / 好感≥90 排队告知 / 分娩 ——
  const list = [...(n.npcPregnancies ?? [])];
  const keep: NpcPregnancy[] = [];
  for (const np of list) {
    const age = n.day - np.startDay;
    let cur = np;
    if (!cur.known && age >= cur.revealDay) {
      cur = { ...cur, known: true, knownDay: n.day };
    }
    if (cur.known && !cur.toldPlayer && age < gest) {
      const aff = n.rel?.[cur.npcId] ?? 0;
      if (aff >= NPC_TELL_AFFINITY && Math.random() < NPC_TELL_CHANCE) {
        cur = { ...cur, toldPlayer: true };
        cues.push(
          `【孕讯】${cur.npcName}与你的好感已达 ${Math.round(aff)}（≥${NPC_TELL_AFFINITY}），决定在本回合找机会亲口告诉你：TA 怀孕了（另一亲是${cur.otherName}）。请自然融入叙事，由 ${cur.npcName} 亲口说出，不要生硬宣读系统信息；不要改动 pregnancy / npcPregnancies 数值。`,
        );
      }
    }
    if (age >= gest) {
      const child = makeChild(n, {
        bearerName: cur.npcName,
        bearerGender: cur.bearerGender ?? (ruleOf("birth") === "male" ? "男" : undefined),
        bearerId: cur.npcId,
        otherId: cur.otherId,
        otherName: cur.otherName,
        otherGender: cur.otherGender,
        legit: cur.otherId === "player" ? !!n.spouses?.includes(cur.npcId) : false,
      });
      const rel = { ...n.rel };
      rel[cur.npcId] = Math.min(affinityCapOf(cur.npcId), (rel[cur.npcId] ?? 0) + 12);
      n = { ...n, children: [...(n.children ?? []), child], rel };
      notes.push(`【新生命】${cur.npcName}历经十月孕期，诞下一名${child.gender === "男" ? "男婴" : "女婴"}。姓名「${child.name}」，${child.constitution}，性格倾向${child.temperament}。出生第 ${child.birthDay} 天，${child.legit ? "婚生" : "非婚生"}，另一位亲人是${cur.otherName}。孩子已加入人脉与通讯录。`);
      if (!born) born = child;
      continue; // 分娩后移出列表
    }
    keep.push(cur);
  }
  n = { ...n, npcPregnancies: keep };

  return { next: n, notes, cues, born };
}

/* 孕期对通告的难度修正（判定减值，供高强度通告使用） */
export const pregnancyGigPenalty = (s: SimState): number => {
  if (!s.pregnancy) return 0;
  const age = s.day - s.pregnancy.startDay;
  return age > 196 ? 25 : age > 84 ? 12 : 5;
};

export const childAgeLabel = (c: Child, day: number): string => {
  const d = Math.max(0, day - c.birthDay);
  if (d < 30) return `${d} 天`;
  if (d < 365) return `${Math.floor(d / 30)} 个月`;
  return `${Math.floor(d / 365)} 岁`;
};

/* AI 上下文块：怀孕状态与子女 */
export function pregnancyPromptBlock(s: SimState | undefined): string {
  if (!s) return "";
  const lines: string[] = [];
  const p = s.pregnancy;
  if (p) {
    const age = s.day - p.startDay;
    if (p.known) lines.push(`【怀孕状态】主角已怀孕第 ${Math.floor(age / 30) + 1} 个月（约 ${Math.floor(age / 7)} 周，孩子另一亲：${p.fatherName}），距预产期约 ${Math.max(0, gestationDays() - age)} 天。叙事须体现孕期身体状况（${age > gestationDays() * 0.65 ? "孕晚期，行动不便、需静养" : age > gestationDays() * 0.28 ? "孕中期，小腹渐显" : "孕早期，孕吐乏力"}），不得安排危险动作戏或饮酒。`);
    else if (age >= 7) lines.push(`【身体暗示（主角尚不知情）】主角近来偶有反胃、嗜睡、口味变化等细微异样，可在叙事中轻描淡写地带出，但不要点破怀孕。`);
  }
  for (const np of s.npcPregnancies ?? []) {
    if (!np.toldPlayer) continue; // 未告知前不进提示词，避免 AI 抢先说破
    const age = s.day - np.startDay;
    lines.push(`【孕讯·已知】${np.npcName}已怀孕第 ${Math.floor(age / 30) + 1} 个月（另一亲：${np.otherName}）；叙事可自然体现，不得安排 TA 做危险动作。`);
  }
  lines.push(`【生育规则】${birthRuleLabel()}；${gestationDays() === GESTATION_DAYS_DEFAULT ? "怀胎十月，第十月必定出生" : `孕期约 ${gestationDays()} 天`}；子女姓氏按冠姓权「${({ father: "随父姓", mother: "随母姓", either: "父母皆可", new: "另立新姓" } as Record<string, string>)[ruleOf("surname")] ?? "随父姓"}」。孕期与分娩由系统推进；NPC 孕讯仅在出现【孕讯】提示或已告知后可写入叙事，AI 不得自行宣布怀孕或生产。`);
  if (s.children?.length) {
    lines.push(`【子女】${s.children.map((c) => `${c.name}（${c.gender}，${childAgeLabel(c, s.day)}，${c.constitution ?? "体质未记录"}，${c.temperament ?? "待观察"}，另一亲${c.fatherName ?? "未知"}，${c.legit ? "婚生" : "非婚生"}）`).join("、")}——子女已在人脉与通讯录中`);
  }
  return lines.length ? lines.join("\n") + "\n\n" : "";
}

/* 新生儿 → 人脉 NPC + 通讯录（GameContext 落档前同步，已建档的跳过） */
export function syncChildNpcs<G extends { sim: SimState; npcs: import("../lib/types").Npc[]; phone?: import("./phone").PhoneState | null }>(g: G): G {
  const kids = g.sim.children ?? [];
  const missing = kids.filter((c) => !g.npcs.some((n) => n.id === c.id));
  const needContact = kids.filter((c) => !(g.phone?.contacts ?? []).includes(c.id));
  if (!missing.length && !needContact.length) return g;
  const npcs = missing.length
    ? [...g.npcs, ...missing.map((c) => ({
      id: c.id, name: c.name, age: "婴儿", identity: "你的孩子", relation: "子女", avatar: "",
      bio: `${c.gender === "男" ? "儿子" : "女儿"}（${c.legit ? "婚生" : "非婚生"}），出生于第 ${c.birthDay} 天，另一位亲人是${c.fatherName ?? "未知"}。${c.constitution ? `初始体质：${c.constitution}。` : ""}${c.temperament ? `气质倾向：${c.temperament}。` : ""}` ,
      mood: "安睡", affinity: 80, dims: [], tags: ["子女"], attrs: [], affinityHistory: [], interactions: [],
      persona: { gender: c.gender },
    }))]
    : g.npcs;
  const met = Array.from(new Set([...(g.sim.metPeople ?? []), ...kids.map((c) => c.id)]));
  const rel = { ...g.sim.rel };
  for (const c of kids) rel[c.id] = rel[c.id] ?? 80;
  const contacts = Array.from(new Set([...(g.phone?.contacts ?? []), ...kids.map((c) => c.id)]));
  const phone = g.phone ? { ...g.phone, contacts } : g.phone;
  return { ...g, npcs, phone, sim: { ...g.sim, metPeople: met, rel } };
}
