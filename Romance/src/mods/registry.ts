import type { WorldRuleDim } from "../game/data";
import { resolveWorldCommsBrand } from "../lib/worldTheme";
/* ═══════════════ 模组注册表 ═══════════════
 * · 内置模组（娱乐圈 / 校园示例）+ 用户模组（JSON 导入，存 localStorage）
 * · 「选择」= 玩家在模组管理里勾选的世界观与叠加包；「生效」= 当前局实际使用的组合。
 *   选择只在开新局时提交为生效（commitSelection）；局中不可切换——读档按存档记录的组合激活（activateWorld）。
 * · 合并顺序：world 在前，addons 按启用顺序在后；后者覆盖前者（同 id 条目替换、键值浅合并）。
 * 引擎通过本文件导出的读取函数取内容，不直接认识任何题材。 */
import { loadGlobal, saveGlobal } from "../lib/saveScope";
import { useSyncExternalStore } from "react";
import { SLOT_KEYS, type ContentSlots, type FeatureFlags, type LoadIssue, type LoadReport, type MapVisuals, type Mod, type ModContent, type PromptFragments, type ResolvedWorld, type SlotKey, type TermKey } from "./types";
import { findIdClashes, forbiddenPlayFields, forbiddenFieldLabels, sanitizeConflictIds, sortByDeps, stripForbiddenPlayFields } from "./playModGuard";
import { stampFromChain, type ItemMemoEntry, type ModStampEntry } from "./modStamp";
import type { LibraryGroup } from "../game/eventLibrary";
import { setSlotReader, setTermReader, termFallback, liveArray, liveRecord, hasSlot, withResolvingWorld, setWorldOwnReader } from "./live";
import entMod from "./ent";
import campusMod from "./campus";
import titlesPlusMod from "./titlesPlus";
import { entPacks, ENT_PACK_IDS } from "./entPacks";
import { ENT_WORLD_ID, installedPlayModSlugSet, resolveInstallAddonModIds, shouldAutoAttachEntPacks } from "./playModCatalog";
import { WORLD_RULE_DIMS, type Gig, type MapLocation } from "../game/data";
import { isGrowEnabled, type GrowContentLike } from "../game/growModules";
import { applyGigPrices } from "../game/gigLibrary";
import type { PersonContent, RoomActivity, RoomContent, RoomItem } from "../worlds/star2005/content";
import { asPhoneOverrides, normalizeWorldPhoneAppsCfg } from "../lib/phoneAppsConfig";
import { asModArray } from "../lib/asModArray";
import { normalizeStartMetList } from "../lib/normalizeStartMet";
import { mergeScriptToneFragments, readScriptTone } from "../lib/scriptTone";
import { normalizeSidelines } from "../lib/sidelines";
import { foldLoreFestivalsIntoWorldBook } from "../lib/worldBookDeps";
import { sanitizeModStrings } from "../lib/sanitizeModStrings";
import { ensureWorldMaps } from "../lib/worldMaps";

const K_USER = "star:mods:user";
const K_SEL = "star:mods:selection";
const K_APPLIED = "star:mods:applied";
export const DEFAULT_WORLD = ENT_WORLD_ID;

export type ModSelection = { world: string; addons: string[] };

const builtins = (): Mod[] => [entMod, campusMod, titlesPlusMod, ...entPacks];

/* —— 持久化 —— */
const read = <T,>(k: string, fb: T): T => {
  return loadGlobal<T>(k, fb); // 模组 = 全局公共数据
};
const write = (k: string, v: unknown) => {
  saveGlobal(k, v);
};

let userMods: Mod[] = []; // 在校验函数定义之后再从本地读取（见下方）
let selection: ModSelection = read<ModSelection>(K_SEL, { world: DEFAULT_WORLD, addons: [] });
// 清掉本地选择里残留的旧「pack-xianyu」记录（咸鱼是手机应用商店的 App，不是模组）
for (const k of [K_SEL, K_APPLIED]) {
  const v = read<ModSelection | null>(k, null);
  if (v?.addons?.includes("pack-xianyu")) write(k, { ...v, addons: v.addons.filter((id) => id !== "pack-xianyu") });
}
selection = { ...selection, addons: selection.addons.filter((id) => id !== "pack-xianyu") };
let applied: ModSelection = read<ModSelection>(K_APPLIED, selection);
let cache: ResolvedWorld | null = null;
let version = 0;
/** 作者预览：内存中的草稿模组，不写入用户模组库 */
let authorPreviewMod: Mod | null = null;
/** 功能注释：预览前同时记下 applied + selection，退出时一并还原（含磁盘） */
let authorPreviewRestore: { applied: ModSelection; selection: ModSelection } | null = null;
let authorPreviewSelection: ModSelection | null = null;
/**
 * 功能注释：开局「游玩偏好」对 playModInstalls 的启用覆盖（slug/modId → on）。
 * 只影响 resolveChain 的安装叠加，不改作品草稿；结束预览 / 清档时清空。
 */
let playModPlayerOverrides: Record<string, boolean> | null = null;

export function setPlayModPlayerOverrides(next: Record<string, boolean> | null) {
  playModPlayerOverrides = next && Object.keys(next).length ? { ...next } : null;
  emit();
}
export function getPlayModPlayerOverrides(): Record<string, boolean> | null {
  return playModPlayerOverrides ? { ...playModPlayerOverrides } : null;
}

/* 监听器用函数声明懒建：函数声明会被提升，模块循环引用时（如 ext.ts / audioLib.ts 在本模块
 * 尚未执行完时就 subscribeMods）也不会触发 TDZ「Cannot access before initialization」 */
function modListeners(): Set<() => void> {
  const f = modListeners as unknown as { s?: Set<() => void> };
  return (f.s ??= new Set());
}
function emit() {
  cache = null;
  version++;
  modListeners().forEach((l) => l());
}
export function subscribeMods(l: () => void) { modListeners().add(l); return () => { modListeners().delete(l); }; }

/* —— 校验 —— */
const ID_RE = /^[a-z0-9][a-z0-9_-]{1,40}$/;
const VER_RE = /^\d+\.\d+\.\d+([-+].*)?$/;
export function validateMod(raw: unknown): string[] {
  const errs: string[] = [];
  if (!raw || typeof raw !== "object") return ["模组必须是一个 JSON 对象"];
  const m = raw as Partial<Mod>;
  if (typeof m.id !== "string" || !ID_RE.test(m.id)) errs.push("id 缺失或不合法（2~41 位小写字母 / 数字 / - _，首字符为字母或数字）");
  if (typeof m.name !== "string" || !m.name.trim()) errs.push("name 缺失");
  if (typeof m.version !== "string" || !VER_RE.test(m.version)) errs.push("version 须为语义化版本，如 1.0.0");
  if (m.kind !== "world" && m.kind !== "addon") errs.push('kind 须为 "world" 或 "addon"');
  if (m.dependencies !== undefined && (!Array.isArray(m.dependencies) || m.dependencies.some((d) => typeof d !== "string")))
    errs.push("dependencies 须为字符串数组");
  if (m.slotMerge !== undefined && m.slotMerge !== "replace" && m.slotMerge !== "merge") errs.push('slotMerge 须为 "replace" 或 "merge"');
  const c = (m as { content?: unknown }).content;
  if (c === undefined) return errs;
  if (!c || typeof c !== "object" || Array.isArray(c)) { errs.push("content 须为对象"); return errs; }
  const ct = c as ModContent;
  const arr = (k: keyof ModContent) => { const v = ct[k]; if (v !== undefined && !Array.isArray(v)) errs.push(`content.${k} 须为数组`); };
  const obj = (k: keyof ModContent) => { const v = ct[k]; if (v !== undefined && (typeof v !== "object" || v === null || Array.isArray(v))) errs.push(`content.${k} 须为对象`); };
  (["npcs", "items", "gigs", "events", "fixedEvents", "storylines", "sidelines", "endings", "worldBook", "worldRules", "gradeDims"] as const).forEach(arr);
  (["rooms", "prompt", "terms", "features", "timeLimit"] as const).forEach(obj);
  const needId = (k: "npcs" | "items" | "gigs" | "events" | "fixedEvents" | "storylines" | "sidelines" | "endings" | "worldBook" | "worldRules") =>
    (Array.isArray(ct[k]) ? (ct[k] as { id?: unknown }[]) : []).forEach((e, i) => {
      if (!e || typeof e.id !== "string" || !e.id) errs.push(`content.${k}[${i}] 缺少 id`);
    });
  (["npcs", "items", "gigs", "events", "fixedEvents", "storylines", "sidelines", "endings", "worldBook", "worldRules"] as const).forEach(needId);
  // 内容槽：类型校验
  const SLOT_ARR = ["trainings", "sideJobs", "zodiacs", "encounters", "sideQuests", "styles", "identities", "backgrounds", "directions", "weekendActs", "titles", "cars", "meals", "lore", "festivals"] as const;
  const SLOT_OBJ = ["stats", "map", "sideQuestCast", "relations", "calendar", "travel", "contracts", "projects", "imageCrisis", "industry", "help", "opening", "cover", "weeklyPaper", "creation", "npcPool", "bills", "pregnancy", "gigPrices", "allowance", "tuning", "play", "avatars", "metricBind"] as const;
  arr("eventGroups");
  (["gameRules", "lookRules"] as const).forEach((k) => {
    arr(k);
    (Array.isArray(ct[k]) ? (ct[k] as { id?: unknown; conds?: unknown; branches?: unknown }[]) : []).forEach((e, i) => {
      if (!e || typeof e.id !== "string" || !e.id) errs.push(`content.${k}[${i}] 缺少 id`);
      else if (k === "gameRules" && !Array.isArray(e.branches)) errs.push(`content.gameRules[${i}].branches 须为数组（每项 { conds, effects }）`);
      else if (k === "lookRules" && !Array.isArray(e.conds)) errs.push(`content.lookRules[${i}].conds 须为数组`);
    });
  });
  SLOT_ARR.forEach((k) => arr(k));
  SLOT_OBJ.forEach((k) => obj(k));
  SLOT_ARR.forEach((k) =>
    (Array.isArray(ct[k]) ? (ct[k] as { id?: unknown }[]) : []).forEach((e, i) => { if (!e || typeof e.id !== "string" || !e.id) errs.push(`content.${k}[${i}] 缺少 id`); }));
  if (ct.startMoney !== undefined && (typeof ct.startMoney !== "number" || !Number.isFinite(ct.startMoney) || ct.startMoney < 0)) errs.push("content.startMoney 须为非负数字");
  if (ct.startDate !== undefined && (typeof ct.startDate !== "string" || !/^\d{4}[-./]\d{2}[-./]\d{2}$/.test(ct.startDate))) errs.push("content.startDate 须形如 2005.01.03");
  if (ct.weather !== undefined && typeof ct.weather !== "string") errs.push("content.weather 须为字符串");
  // 功能注释：startTime/dayStart/dayEnd 已下线，旧稿残留字段不再校验、也不再作为错误拦截保存
  if (ct.school !== undefined && typeof ct.school !== "string") errs.push("content.school 须为字符串");
  const strArr = (v: unknown) => Array.isArray(v) && v.every((x) => typeof x === "string");
  if (ct.parentJobs !== undefined && !strArr(ct.parentJobs)) errs.push("content.parentJobs 须为字符串数组");
  if (ct.fameTiers !== undefined) {
    if (!Array.isArray(ct.fameTiers)) errs.push("content.fameTiers 须为数组");
    else ct.fameTiers.forEach((t, i) => { if (typeof t?.min !== "number" || typeof t?.label !== "string") errs.push(`content.fameTiers[${i}] 须含 min（数字）与 label`); });
  }
  if (Array.isArray(ct.titles)) ct.titles.forEach((t, i) => {
    if (!t?.req || typeof t.req !== "object") errs.push(`content.titles[${i}].req 须为对象（如 { "fame": 100 }）`);
    else for (const [k, v] of Object.entries(t.req)) if (typeof v !== "number") errs.push(`content.titles[${i}].req.${k} 须为数字阈值（键可为 fame / reputation / works / awards、stat:<能力>、c:<自定义属性>）`);
    if (!["青铜", "白银", "黄金", "钻石"].includes(t?.tier as string)) errs.push(`content.titles[${i}].tier 须为 青铜 / 白银 / 黄金 / 钻石`);
  });
  if (Array.isArray(ct.cars)) ct.cars.forEach((c, i) => { if (typeof c?.price !== "number" || typeof c?.resale !== "number") errs.push(`content.cars[${i}] 须含 price 与 resale（残值率 0~1）`); });
  if (Array.isArray(ct.weekendActs)) ct.weekendActs.forEach((w, i) => { if (typeof w?.name !== "string" || typeof w?.cost !== "number") errs.push(`content.weekendActs[${i}] 须含 name 与 cost`); });
  if (Array.isArray(ct.meals)) ct.meals.forEach((m, i) => { if (typeof m?.name !== "string" || typeof m?.cost !== "number") errs.push(`content.meals[${i}] 须含 name 与 cost（每周伙食费）`); });
  if (ct.npcPool) for (const k of ["names", "randomNames", "directions", "personalities", "prefs"] as const) if (ct.npcPool[k] !== undefined && !strArr(ct.npcPool[k])) errs.push(`content.npcPool.${k} 须为字符串数组`);
  if (ct.bills) for (const k of ["weekly", "monthly"] as const) {
    const v = ct.bills[k];
    if (v !== undefined && (!Array.isArray(v) || v.some((b) => typeof b?.label !== "string" || typeof b?.amount !== "number"))) errs.push(`content.bills.${k} 须为 { label, amount } 数组`);
  }
  if (ct.bills?.tiers !== undefined) {
    if (!Array.isArray(ct.bills.tiers)) errs.push("content.bills.tiers 须为数组（每项 { minFame, weekly?, monthly? }）");
    else ct.bills.tiers.forEach((t, i) => { if (typeof t?.minFame !== "number") errs.push(`content.bills.tiers[${i}].minFame 须为数字（名气门槛）`); });
  }
  if (ct.gigPrices) for (const [k, v] of Object.entries(ct.gigPrices)) if (!Array.isArray(v) || v.length < 5 || v.some((x) => typeof x !== "number")) errs.push(`content.gigPrices.${k} 须为 5 个数字（星级 1~5）`);
  if (ct.creation) for (const k of ["identityOpts", "backgroundOpts", "klassOpts"] as const) if (ct.creation[k] !== undefined && !strArr(ct.creation[k])) errs.push(`content.creation.${k} 须为字符串数组`);
  if (ct.stats) {
    const KEYS = ["yanji", "geyi", "koucai", "yitai", "donggan", "tineng", "caizhi", "zixin"];
    for (const part of ["labels", "base"] as const) for (const k of Object.keys(ct.stats[part] ?? {})) if (!KEYS.includes(k)) errs.push(`content.stats.${part}.${k} 不是引擎八维键（${KEYS.join(" / ")}）`);
    if (ct.stats.order !== undefined && (!Array.isArray(ct.stats.order) || ct.stats.order.some((k) => !KEYS.includes(k)))) errs.push("content.stats.order 须为八维键数组");
  }
  if (Array.isArray(ct.encounters)) ct.encounters.forEach((e, i) => { if (typeof e?.personId !== "string") errs.push(`content.encounters[${i}] 缺少 personId`); if (typeof e?.seed !== "string") errs.push(`content.encounters[${i}] 缺少 seed`); });
  if (Array.isArray(ct.sideQuests)) ct.sideQuests.forEach((q, i) => { if (!Array.isArray(q?.scene)) errs.push(`content.sideQuests[${i}].scene 须为字符串数组`); });
  if (ct.projects && !Array.isArray(ct.projects.projects)) errs.push("content.projects.projects 须为项目模板数组（其余规则参数可省略，沿用引擎默认）");
  if (ct.help && !Array.isArray(ct.help.docs)) errs.push("content.help.docs 须为数组");
  if (ct.contracts && !Array.isArray(ct.contracts.signing)) errs.push("content.contracts.signing 须为数组");
  if (ct.rooms && typeof ct.rooms === "object") {
    const ids = new Set(Object.keys(ct.rooms));
    for (const [rid, r] of Object.entries(ct.rooms)) {
      // 功能注释：数组也是 object；旧清洗曾把 id=shop 收成 [{…}]，须显式拒绝
      if (!r || typeof r !== "object" || Array.isArray(r)) { errs.push(`rooms.${rid} 须为对象`); continue; }
      if (typeof r.desc !== "string") errs.push(`rooms.${rid}.desc 缺失`);
      for (const [d, to] of Object.entries(r.exits ?? {})) if (to && !ids.has(to as string)) errs.push(`rooms.${rid}.exits.${d} 指向不存在的房间「${to}」`);
    }
    if (ct.startRoom && !ids.has(ct.startRoom)) errs.push(`startRoom「${ct.startRoom}」不在 rooms 中`);
  }
  if (Array.isArray(ct.encounters) && Array.isArray(ct.npcs)) {
    const ids = new Set(ct.npcs.map((n) => n?.id));
    ct.encounters.forEach((e) => { if (e?.personId && !ids.has(e.personId)) errs.push(`邂逅「${e.label ?? e.id}」的 personId「${e.personId}」不在本模组 npcs 中（若依赖其他模组可忽略）`); });
  }
  if (Array.isArray(ct.npcs) && ct.rooms) ct.npcs.forEach((n) => { if (n?.home && !(n.home in ct.rooms!)) errs.push(`NPC「${n.name ?? n.id}」的 home「${n.home}」不在 rooms 中`); });
  return errs;
}

/* 用户模组：仅载入仍能通过校验的条目 */
// 功能注释：校验允许省略 content；落到内存时补成 {}，否则合并链 / 内容槽读取处处 .content.xxx 会崩
userMods = asModArray<Mod>(read<Mod[]>(K_USER, []))
  .filter((m) => validateMod(m).length === 0)
  .map((m) => (m.content && typeof m.content === "object" ? m : { ...m, content: {} as ModContent }));

/* —— 查询 —— */
export const allMods = (): Mod[] => (
  authorPreviewMod ? [...builtins(), ...userMods, authorPreviewMod] : [...builtins(), ...userMods]
);
export const modById = (id: string) => {
  if (authorPreviewMod && authorPreviewMod.id === id) return authorPreviewMod;
  return allMods().find((m) => m.id === id);
};
export const getSelection = () => selection;
export const getApplied = () => applied;
export const isAuthorPreviewModActive = () => !!authorPreviewMod;

/**
 * 功能注释：用编辑器草稿临时覆盖「生效」与「选择」。
 * 封面 / 建角读的是 selection（selectedSlot），只改 applied 会导致预览仍显示库里旧世界；
 * 内存同步 selection，不写 K_SEL / K_APPLIED，退出时还原。
 */
export function beginAuthorPreviewMod(draft: Mod): { ok: true } | { ok: false; errors: string[] } {
  try {
    // 功能注释：预览入口再洗一遍脏字符串/数组，避免编辑器 clean() 未 sanitize 时封面/建角读 .length 崩
    const mod: Mod = sanitizeModStrings({
      ...structuredClone(draft),
      content: draft.content ?? {},
      builtin: false,
    });
    if (!mod.id?.trim()) return { ok: false, errors: ["缺少模组 id"] };
    if (mod.kind !== "world" && mod.kind !== "addon") mod.kind = "world";
    // 功能注释：实时预览每轮都会重入；只在首次进入时记还原点，否则会把上一轮预览状态当成玩家真实选择写回磁盘
    if (!authorPreviewRestore) {
      authorPreviewRestore = {
        applied: { world: applied.world, addons: [...applied.addons] },
        selection: { world: selection.world, addons: [...selection.addons] },
      };
    }
    const realApplied = authorPreviewRestore.applied;
    authorPreviewMod = mod;
    if (mod.kind === "world") {
      // 功能注释：dependencies 偶发脏对象；asModArray 后再筛叠加包，禁止 .filter / for-of 炸预览
      const addons = asModArray<string>(mod.dependencies).filter((id) => {
        const d = id === mod.id ? null : (builtins().find((b) => b.id === id) || userMods.find((u) => u.id === id));
        return d?.kind === "addon";
      });
      applied = { world: mod.id, addons };
      // 功能注释：封面 Cover / 建角 CharacterCreate 走 selectedSlot，必须与草稿 id 对齐
      selection = { world: mod.id, addons };
    } else {
      const base = asModArray<string>(mod.dependencies).find((id) => modById(id)?.kind === "world");
      const world = base ?? (realApplied.world || DEFAULT_WORLD);
      const inherited = world === realApplied.world ? realApplied.addons : [];
      const dependencies = asModArray<string>(mod.dependencies).filter((id) => modById(id)?.kind === "addon");
      const addons = [...new Set([...inherited, ...dependencies].filter((id) => id !== mod.id)), mod.id];
      applied = { world, addons };
      selection = { world, addons };
    }
    authorPreviewSelection = applied;
    emit();
    return { ok: true };
  } catch (e) {
    // 功能注释：失败时还原到进入前的真实状态，而不是丢掉还原点
    if (authorPreviewRestore) { applied = authorPreviewRestore.applied; selection = authorPreviewRestore.selection; }
    authorPreviewMod = null;
    authorPreviewSelection = null;
    authorPreviewRestore = null;
    return { ok: false, errors: [`无法启动预览：${(e as Error).message || e}`] };
  }
}

/** 功能注释：结束作者预览，还原进入前的 applied + selection（并写回磁盘，防止预览期被 commit 污染） */
export function endAuthorPreviewMod() {
  authorPreviewMod = null;
  authorPreviewSelection = null;
  playModPlayerOverrides = null;
  if (authorPreviewRestore) {
    applied = authorPreviewRestore.applied;
    selection = authorPreviewRestore.selection;
    write(K_APPLIED, applied);
    write(K_SEL, selection);
    authorPreviewRestore = null;
  }
  emit();
}

/* 依赖检查：返回某模组在给定组合中缺失的依赖 */
export function missingDeps(mod: Mod, sel: ModSelection): string[] {
  const present = new Set([sel.world, ...sel.addons]);
  const out = (mod.dependencies ?? []).filter((d) => !present.has(d) || !modById(d));
  // 带版本要求的依赖（.nmod deps）：须已启用、版本够新，且排在本包之前加载
  const order = [sel.world, ...sel.addons];
  for (const d of mod.deps ?? []) {
    const dm = modById(d.id);
    if (!dm || !present.has(d.id)) { if (!out.includes(d.id)) out.push(d.id); continue; }
    if (d.min && cmpVer(dm.version, d.min) < 0) out.push(`${d.id}（需 ≥ ${d.min}，当前 ${dm.version}）`);
    else if (order.includes(mod.id) && order.indexOf(d.id) > order.indexOf(mod.id)) out.push(`${d.id}（须排在本包之前加载）`);
  }
  return out;
}
/* 语义化版本比较：a<b 返回负数 */
export function cmpVer(a: string, b: string): number {
  const pa = a.split(/[.+-]/).map((x) => parseInt(x, 10) || 0), pb = b.split(/[.+-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) - (pb[i] ?? 0);
  return 0;
}

/* 组合级问题清单（管理面板展示） */
export function selectionProblems(sel: ModSelection = selection): string[] {
  const p: string[] = [];
  const w = modById(sel.world);
  if (!w) p.push(`世界观「${sel.world}」不存在，将回退到「${DEFAULT_WORLD}」`);
  else if (w.kind !== "world") p.push(`「${w.name}」不是世界观模组`);
  // 功能注释：统一走加载报告（含世界安装记录、依赖排序、撞名、越界字段），与预览 / 开局同一份判定
  p.push(...describeLoadReport(resolve(sel).report));
  return p;
}

const modName = (id: string) => modById(id)?.name ?? id;

/** 功能注释：加载报告 → 创作者可读的提示句 */
export function describeLoadReport(report: LoadReport | undefined): string[] {
  if (!report) return [];
  return report.issues.map((i) => {
    switch (i.kind) {
      case "missing": return `玩法「${i.mod}」本机找不到，已跳过`;
      case "missingDep": return `玩法「${modName(i.mod)}」缺少依赖：${i.deps.join("、")}，未生效`;
      case "cycle": return `玩法互相依赖成环：${i.mods.map(modName).join(" ↔ ")}，均未生效`;
      case "conflict": return `玩法「${modName(i.mod)}」与「${modName(i.with)}」互斥，前者未生效`;
      case "idClash": return `玩法「${modName(i.mod)}」的 ${i.slot}/${i.id} 与「${i.with}」同名，已覆盖对方（有意覆盖请写 override: true）`;
      case "forbiddenField": return `玩法「${modName(i.mod)}」写了世界本体字段：${forbiddenFieldLabels(i.fields).join("、")}（玩法包不应改世界设定）`;
    }
  });
}

/** 功能注释：当前生效世界的加载报告（预览壳 / 编辑器提示用） */
export const getLoadReport = (): LoadReport | undefined => getWorld().report;

/* —— 合并 —— */
type WithId = { id: string };
const mergeById = <T extends WithId>(base: T[], over: T[] | undefined): T[] => {
  // 功能注释：base/over 都可能被 AI 写成非数组；先 asModArray 再合并，禁止 [...over] 炸 is not iterable
  const safeBase = asModArray<T>(base);
  const safeOver = asModArray<T>(over);
  if (!safeOver.length) return safeBase;
  const idx = new Map(safeBase.map((e, i) => [e.id, i]));
  const out = [...safeBase];
  for (const e of safeOver) {
    if (!e || typeof e !== "object") continue;
    const i = idx.get(e.id);
    if (i === undefined) { idx.set(e.id, out.length); out.push(e); }
    else out[i] = e;
  }
  return out;
};

const NO_FALLBACK_TERMS: TermKey[] = ["city", "industry", "celebrity"];
/**
 * 功能注释：所有世界只继承娱乐圈的底栏页签 / 提示文案；玩法叫法（货币、粉丝、通告…）不得泄漏到别的题材，
 * 否则 money 恒为「收入」、建角货币名读不到。娱乐圈本体的玩法叫法见 ENT_PLAY_TERMS。
 */
const entTermsBase = () => {
  const t = { ...(entMod.content.terms ?? {}) } as Record<string, string | undefined>;
  for (const k of NO_FALLBACK_TERMS) delete t[k];
  for (const k of Object.keys(t)) if (!k.startsWith("tab") && !k.startsWith("hint")) delete t[k];
  return t as Partial<Record<TermKey, string>>;
};
/** 功能注释：娱乐圈本体（及基于它的作品）未写叫法时的默认，保持原版体验 */
const ENT_PLAY_TERMS: Partial<Record<TermKey, string>> = {
  fans: "粉丝", company: "经纪公司", member: "艺人", fee: "片酬", contract: "经纪合约", celebrity: "艺人",
};

function resolve(sel: ModSelection): ResolvedWorld {
  let world = modById(sel.world);
  // 功能注释：作者预览中草稿必须当世界根；找不到时禁止静默掉进娱乐圈「本体」，否则建角标题变「本体」且读不到表单预设
  if (authorPreviewMod?.kind === "world") {
    world = authorPreviewMod;
  } else if (!world || world.kind !== "world") {
    world = entMod;
  }
  // 功能注释：合并期间玩法包 getter 读的世界 id / 世界自身内容走解析上下文，禁止回调 getWorld() 递归
  const w = world;
  return withResolvingWorld({
    id: w.id,
    content: (w.content ?? {}) as Record<string, unknown>,
    themeCode: w.themeCode ?? null,
    themeLabel: w.themeLabel ?? null,
  }, () => resolveChain(sel, w));
}

function resolveChain(sel: ModSelection, world: Mod): ResolvedWorld {
  const chain: Mod[] = [world];
  const issues: LoadIssue[] = [];
  const skipped: string[] = [];
  // 功能注释：预览 / 开局都要读世界自己的 playModInstalls（不只 dependencies / 选择的叠加包）；
  // 安装顺序在前、手选叠加包在后，同 id 只进链一次。无安装记录的世界（含娱乐圈）这里为空，行为不变。
  // 功能注释：预览 / 开局的叠加链读世界 playModInstalls；安装顺序在前、手选叠加包在后
  const installAddonIds = resolveInstallAddonModIds(world.content?.playModInstalls, (id) => modById(id)?.kind === "addon", playModPlayerOverrides);
  const requested = Array.from(new Set([...installAddonIds, ...sel.addons]));
  // 功能注释：依赖排序——被依赖的包先合并；不违反依赖时保持安装顺序；成环的包整体不进链
  const depIds = (m: Mod | undefined) => [...asModArray<string>(m?.dependencies), ...asModArray<{ id: string }>(m?.deps).map((d) => d?.id)].filter((x): x is string => typeof x === "string");
  const { order: addonIds, cycle } = sortByDeps(requested, (id) => depIds(modById(id)));
  if (cycle.length) { issues.push({ kind: "cycle", mods: cycle }); skipped.push(...cycle); }
  for (const id of addonIds) {
    const a = modById(id);
    if (!a || a.kind !== "addon") { issues.push({ kind: "missing", mod: id }); skipped.push(id); continue; }
    // 功能注释：依赖必须已经进链（排在前面且自身没被跳过），否则不进链并写明原因，不再静默丢弃
    const loaded = chain.slice(1).map((m) => m.id);
    const miss = missingDeps(a, { world: world.id, addons: [...loaded, id] });
    if (miss.length) { issues.push({ kind: "missingDep", mod: id, deps: miss.map(modName) }); skipped.push(id); continue; }
    // 功能注释：互斥（双向）——先进链的保留，后来的不生效
    {
      const mine = sanitizeConflictIds(a.conflictsWith, a.id);
      const hit = chain.slice(1).find((m) => mine.includes(m.id) || sanitizeConflictIds(m.conflictsWith, m.id).includes(a.id));
      if (hit) { issues.push({ kind: "conflict", mod: id, with: hit.id }); skipped.push(id); continue; }
    }
    if (!a.builtin) {
      const bad = forbiddenPlayFields(a.content);
      if (bad.length) issues.push({ kind: "forbiddenField", mod: id, fields: bad });
      const bases = chain.map((m) => ({ name: m.name, content: m.content }));
      // 星座池沿用本体默认项时只是为了补充/调整建角池，不应把同名默认星座当成误撞名提示。
      // 旧玩法包可能没有保存 override:true，运行时也要保持与新包一致的加载体验。
      for (const c of findIdClashes(a.content, bases)) {
        if (c.slot === "zodiacs") continue;
        issues.push({ kind: "idClash", mod: id, ...c });
      }
      // 功能注释：玩法包禁止改建角/开场等世界本体槽；只警告会让 creation:{cta} 整槽盖掉作品预设姓名
      const { content: stripped } = stripForbiddenPlayFields(a.content);
      chain.push(stripped === a.content ? a : { ...a, content: stripped });
      continue;
    }
    chain.push(a);
  }
  const wc = world.content;
  // 功能注释：下列字段 AI 常写成单对象；一律 asModArray，禁止预览 getWorld() 时 [...x] → is not iterable
  const content: ResolvedWorld["content"] = {
    rooms: { ...(wc.rooms ?? {}) },
    worldMaps: Array.isArray(wc.worldMaps) ? wc.worldMaps.map((m) => ({ ...m })) : undefined,
    startRoom: wc.startRoom,
    // 功能注释：地点/人物/物品缺 name 时 EntityText 会读 .length 崩；无 name 用 id 兜底
    locations: asModArray<{ id?: string; name?: unknown }>(wc.locations).map((l) => ({
      ...l,
      name: typeof l.name === "string" && l.name.trim() ? l.name.trim() : String(l.id ?? "地点"),
    })) as ResolvedWorld["content"]["locations"],
    startMet: normalizeStartMetList(wc.startMet),
    npcs: asModArray<{ id?: string; name?: unknown }>(wc.npcs).map((n) => ({
      ...n,
      name: typeof n.name === "string" && n.name.trim() ? n.name.trim() : String(n.id ?? "人物"),
    })) as ResolvedWorld["content"]["npcs"],
    items: asModArray<{ id?: string; name?: unknown }>(wc.items).map((it) => ({
      ...it,
      name: typeof it.name === "string" && it.name.trim() ? it.name.trim() : String(it.id ?? "物品"),
    })) as ResolvedWorld["content"]["items"],
    gigs: asModArray(wc.gigs),
    events: asModArray(wc.events),
    fixedEvents: asModArray(wc.fixedEvents),
    endings: asModArray(wc.endings),
    timeLimit: wc.timeLimit ? { ...wc.timeLimit } : undefined,
    gradeDims: (() => {
      const dims = asModArray<{ id?: string; src?: Record<string, unknown> }>(wc.gradeDims);
      return dims.length ? dims.map((d) => ({ ...d, src: { ...(d.src ?? {}) } })) as NonNullable<ResolvedWorld["content"]["gradeDims"]> : undefined;
    })(),
    // 功能注释：开局种子只认世界书；旧详细设定/节日在此并入，避免与世界书各写一份
    worldBook: (foldLoreFestivalsIntoWorldBook({
      worldBook: asModArray(wc.worldBook),
      lore: asModArray(wc.lore),
      festivals: asModArray(wc.festivals),
    }).worldBook ?? []),
    income: asModArray(wc.income),
    gameRules: asModArray(wc.gameRules),
    storylines: asModArray(wc.storylines),
    sidelines: normalizeSidelines(wc.sidelines),
    lookRules: asModArray(wc.lookRules),
    // 功能注释：缺 options 的世界规则维度会让建角 WorldRuleCards 读 .length 崩；回退引擎默认
    worldRules: (() => {
      const raw = asModArray<{ options?: unknown[] }>(wc.worldRules);
      const ok = raw.filter((d) => d && Array.isArray(d.options) && d.options.length);
      return ok.length
        ? (ok.map((d) => ({ ...d, options: asModArray<string>(d.options) })) as unknown as typeof WORLD_RULE_DIMS)
        : [...WORLD_RULE_DIMS];
    })(),
    prompt: { ...(wc.prompt ?? {}) },
    terms: { ...entTermsBase(), ...(wc.terms ?? {}) }, // 旧模组术语仍合并读取；页签名可由底栏编辑器同步
    navTabs: (() => {
      const tabs = asModArray<{ id?: string }>(wc.navTabs);
      return tabs.length ? tabs.map((t) => ({ ...t })) : undefined;
    })() as ResolvedWorld["content"]["navTabs"],
    navSize: wc.navSize,
    // 功能注释：AI 常写 {apps:[]}；禁止 [...非数组] / ?.length 误判，统一收成覆盖表
    phoneAppsCfg: (() => {
      // 功能注释：[] = 明确没装应用，不得收成 undefined（否则会被当旧作品预装 11 个官方应用）
      return normalizeWorldPhoneAppsCfg(wc.phoneAppsCfg);
    })(),
    phoneHomeWallpaper: wc.phoneHomeWallpaper,
    phoneCommSkin: wc.phoneCommSkin,
    features: { ...(wc.features ?? {}) },
    theme: { ...(wc.theme ?? {}) },
    // 功能注释：题材在 Mod 根字段；解析结果挂到 content 便于 UI 读；themeTagIds 最多 2 个
    themeTagIds: Array.isArray(world.themeTagIds)
      ? world.themeTagIds.map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, 2)
      : undefined,
    themeTagId: world.themeTagId ?? null,
    themeLabel: typeof world.themeLabel === "string" ? world.themeLabel : undefined,
    themeCode: typeof world.themeCode === "string" ? world.themeCode : undefined,
    // 功能注释：开局创意工坊勾选与编辑器安装列表同源
    playModInstalls: asModArray(wc.playModInstalls).length
      ? asModArray(wc.playModInstalls).map((x) => ({ ...x }))
      : undefined,
    workshop: wc.workshop ? { ...wc.workshop } : undefined,
  };
  for (const a of chain.slice(1)) {
    const c = a.content;
    if (c.rooms) Object.assign(content.rooms, c.rooms);
    if (c.worldMaps?.length) {
      // 功能注释：叠加包大地图按 id 合并；同 id 以后者为准
      const byId = new Map((content.worldMaps ?? []).map((m) => [m.id, m]));
      for (const m of c.worldMaps) if (m?.id) byId.set(m.id, { ...m });
      content.worldMaps = [...byId.values()];
    }
    if (c.startRoom) content.startRoom = c.startRoom;
    {
      // 功能注释：AI/脏数据可能把 startMet 写成对象或字符串，规范化后再合并
      const addonMet = normalizeStartMetList(c.startMet);
      if (addonMet?.length) {
        content.startMet = normalizeStartMetList([...(content.startMet ?? []), ...addonMet]);
      }
    }
    content.locations = mergeById(content.locations, c.locations);
    content.npcs = mergeById(content.npcs, c.npcs);
    content.items = mergeById(content.items, c.items);
    content.gigs = mergeById(content.gigs, c.gigs);
    content.events = mergeById(content.events, c.events);
    content.fixedEvents = mergeById(content.fixedEvents, c.fixedEvents);
    content.endings = mergeById(content.endings, c.endings);
    if (c.timeLimit) content.timeLimit = { ...c.timeLimit };
    {
      const dims = asModArray<{ src?: Record<string, unknown> }>(c.gradeDims);
      if (dims.length) content.gradeDims = dims.map((d) => ({ ...d, src: { ...(d.src ?? {}) } })) as NonNullable<ResolvedWorld["content"]["gradeDims"]>;
    }
    content.worldBook = mergeById(content.worldBook, asModArray(c.worldBook));
    content.income = mergeById(content.income, asModArray(c.income));
    content.gameRules = mergeById(content.gameRules, asModArray(c.gameRules));
    content.storylines = mergeById(content.storylines, asModArray(c.storylines));
    content.sidelines = mergeById(content.sidelines, normalizeSidelines(c.sidelines));
    content.lookRules = mergeById(content.lookRules, asModArray(c.lookRules));
    // 功能注释：叠加包 worldRules 可能缺 options；合并后再滤，避免脏维进建角 WorldRuleCards
    {
      type RuleDim = { id: string; options?: unknown[] };
      const overRules = asModArray<{ id?: string; options?: unknown[] }>(c.worldRules).filter(
        (d): d is RuleDim => typeof d?.id === "string" && !!d.id,
      );
      const merged = mergeById(asModArray<RuleDim>(content.worldRules), overRules);
      const ok = merged.filter((d) => Array.isArray(d.options) && d.options.length > 0);
      content.worldRules = (ok.length ? ok : [...WORLD_RULE_DIMS]) as typeof content.worldRules;
    }
    // 提示片段：各包的新旧系统提示词按加载顺序追加；terminology 追加，其余后包覆盖
    const p = c.prompt ?? {};
    content.prompt = mergeScriptToneFragments(content.prompt, {
      ...p,
      terminology: [content.prompt.terminology, p.terminology].filter(Boolean).join("\n") || undefined,
    });
    Object.assign(content.terms, c.terms ?? {});
    // 底栏：后包覆盖前包的顺序 / 显隐 / 格数
    {
      const tabs = asModArray<{ id?: string }>(c.navTabs);
      if (tabs.length) content.navTabs = tabs.map((t) => ({ ...t })) as NonNullable<ResolvedWorld["content"]["navTabs"]>;
    }
    if (c.navSize) content.navSize = c.navSize;
    {
      const addonApps = asPhoneOverrides(c.phoneAppsCfg);
      if (addonApps.length) {
        // 按 id 覆盖合并应用配置（后包覆盖前包同 id）
        const map = new Map((content.phoneAppsCfg ?? []).map((a) => [a.id, a]));
        for (const a of addonApps) map.set(a.id, { ...(map.get(a.id) ?? { id: a.id }), ...a });
        content.phoneAppsCfg = [...map.values()];
      }
    }
    if (c.phoneHomeWallpaper) content.phoneHomeWallpaper = c.phoneHomeWallpaper;
    if (c.phoneCommSkin) content.phoneCommSkin = c.phoneCommSkin;
    // 功能注释：phoneAppsExtra 常被 AI 写成对象；禁止 [...非数组] → is not iterable
    const extra = [...asModArray<string>(content.features.phoneAppsExtra), ...asModArray<string>(c.features?.phoneAppsExtra)];
    Object.assign(content.features, c.features ?? {});
    if (extra.length) content.features.phoneAppsExtra = [...new Set(extra)];
    Object.assign(content.theme, c.theme ?? {});
  }
  // 通告库价目表：沿合并链取最后声明者，按本世界价目重算库内通告
  const prices = [...chain].reverse().find((m) => m.content.gigPrices)?.content.gigPrices;
  content.gigs = applyGigPrices(content.gigs, prices);
  // 功能注释：叠加包 merge 后又可能带回无 name 条目；统一补齐，禁止 EntityText 读 .length 崩
  const ensureName = <T extends { id?: string; name?: unknown }>(row: T, fallback: string): T & { name: string } => ({
    ...row,
    name: typeof row.name === "string" && row.name.trim() ? row.name.trim() : String(row.id ?? fallback),
  });
  content.locations = content.locations.map((l) => ensureName(l, "地点"));
  content.npcs = content.npcs.map((n) => ensureName(n, "人物"));
  content.items = content.items.map((it) => ensureName(it, "物品"));
  // 地点名录缺失的房间：由 rooms[].name 推导（模组世界无需单独维护 LOCATIONS）
  const have = new Set(content.locations.map((l) => l.id));
  for (const [id, r] of Object.entries(content.rooms)) {
    if (!have.has(id)) {
      // 功能注释：AI 地点 desc/name 可能非字符串；禁止 .slice / 非字符串 name 进 EntityText
      const desc = typeof r.desc === "string" ? r.desc.slice(0, 18) : "";
      const roomName = typeof r.name === "string" && r.name.trim() ? r.name.trim() : id;
      content.locations.push({ id, name: roomName, icon: "", func: desc, tier: "P1", action: "", hint: "" });
    }
  }
  // 功能注释：保证大地图层存在，并把未挂图的地点归入默认大地图
  {
    const ensured = ensureWorldMaps(content.rooms, content.worldMaps);
    content.rooms = ensured.rooms;
    content.worldMaps = ensured.worldMaps;
  }
  const report: LoadReport = { chain: chain.map((m) => m.id), skipped, issues };
  return { worldId: world.id, addonIds: chain.slice(1).map((m) => m.id), chain, content, report };
}

/* 当前生效世界（缓存，模组变动时失效） */
export function getWorld(): ResolvedWorld {
  return (cache ??= resolve(authorPreviewSelection ?? applied));
}

/* 两层浅合并：顶层键合并，值也是普通对象时再合并一层（如 stats.labels 只改一个能力的叫法） */
const merge2 = (a: Record<string, unknown>, b: Record<string, unknown>) => {
  const out: Record<string, unknown> = { ...a };
  for (const [k, v] of Object.entries(b)) {
    const cur = out[k];
    out[k] = v && cur && typeof v === "object" && typeof cur === "object" && !Array.isArray(v) && !Array.isArray(cur) ? { ...cur, ...v } : v;
  }
  return out;
};
/* —— 内容槽读取：沿合并链自后向前取第一个声明者（叠加包整槽覆盖世界观） —— */
const slotCache = new WeakMap<ResolvedWorld, Map<string, { has: boolean; value: unknown }>>();
/* 本局开局日期（建角时玩家自选）：覆盖世界观的 startDate 槽，只作用于当前存档 */
let startDateOverride: string | undefined;
export function setStartDateOverride(d?: string) { startDateOverride = d && /^\d{4}[-./]\d{2}[-./]\d{2}$/.test(d) ? d : undefined; }
function readSlot(key: string) {
  const w = getWorld();
  if (key === "startDate" && startDateOverride) return { has: true, value: startDateOverride as unknown, worldId: w.worldId };
  let m = slotCache.get(w);
  if (!m) { m = new Map(); slotCache.set(w, m); }
  let r = m.get(key);
  if (!r) {
    r = { has: false, value: undefined };
    // 功能注释：creation 与 selectedSlot 同规则——后包可补文案，世界 builtin 预设不丢
    if (key === "creation") {
      const merged = mergeCreationSlot(w.chain);
      r = merged !== undefined ? { has: true, value: merged } : { has: false, value: undefined };
    } else {
      // 自前向后叠：merge 模式的模组对 id 列表按 id 合并，其余整槽替换
      for (const mod of w.chain) {
        const v = (mod.content as Record<string, unknown>)[key];
        if (v === undefined) continue;
        const canMerge: boolean = mod.slotMerge === "merge" && r.has && Array.isArray(r.value) && Array.isArray(v) && v.every((x) => x && typeof (x as WithId).id === "string");
        const isObj = (x: unknown) => !!x && typeof x === "object" && !Array.isArray(x);
        // 对象槽（stats / tuning / bills…）在 merge 模式下浅合并：只改写到的键
        const objMerge: boolean = mod.slotMerge === "merge" && r.has && isObj(r.value) && isObj(v);
        r = { has: true, value: canMerge ? mergeById(r.value as WithId[], v as WithId[]) : objMerge ? merge2(r.value as Record<string, unknown>, v as Record<string, unknown>) : v };
      }
    }
    m.set(key, r);
  }
  return { ...r, worldId: w.worldId };
}
setSlotReader(readSlot);
setWorldOwnReader(() => {
  const w = getWorld();
  const root = w.chain[0];
  return {
    id: w.worldId,
    content: (root?.content ?? {}) as Record<string, unknown>,
    themeCode: root?.themeCode ?? null,
    themeLabel: root?.themeLabel ?? null,
  };
});
/* 当前世界是否声明了某内容槽（UI 据此隐藏未提供的功能） */
export const worldHas = (k: SlotKey): boolean => hasSlot(k);
export function getWorldSlot<K extends SlotKey>(k: K): ContentSlots[K] | undefined {
  const r = readSlot(k);
  return r.has ? (r.value as ContentSlots[K]) : undefined;
}
export const getWorldMap = (): MapVisuals => getWorldSlot("map") ?? {};
/* 事件编辑器的事件库分组：模组声明 eventGroups 则用之，否则把本世界 events 归为一组 */
export function getWorldEventGroups(): LibraryGroup[] {
  const g = getWorldSlot("eventGroups");
  if (g && g.length) return g;
  const ev = getWorldEvents();
  return ev.length ? [{ id: `${getWorldId()}_events`, kind: "random", title: `${getWorld().chain[0].name} · 事件`, desc: "本世界观模组自带的事件", events: ev }] : [];
}
export { SLOT_KEYS };

/* —— 变更 —— */
export function selectWorld(id: string) {
  const m = modById(id);
  if (!m || m.kind !== "world") throw new Error(`「${id}」不是可用的世界观模组`);
  selection = { ...selection, world: id };
  write(K_SEL, selection);
  emit();
}
export function toggleAddon(id: string, on: boolean) {
  const m = modById(id);
  if (!m || m.kind !== "addon") throw new Error(`「${id}」不是叠加包`);
  const rest = selection.addons.filter((x) => x !== id);
  if (on) {
    // 依赖链阻断：缺失的前置必须先启用
    const miss = missingDeps(m, { ...selection, addons: [...rest, id] });
    if (miss.length) throw new Error(`「${m.name}」缺少前置依赖：${miss.join("、")}。请先导入并启用（并排在它前面）`);
  }
  selection = { ...selection, addons: on ? [...rest, id] : rest };
  write(K_SEL, selection);
  emit();
}
/* 用另一个叠加包顶替已启用的叠加包（保持原位置）：内置玩法包另存为「我的」副本后直接换上 */
export function replaceAddon(oldId: string, newId: string) {
  if (!selection.addons.includes(oldId) || !modById(newId)) return false;
  const rest = selection.addons.filter((x) => x !== newId);
  selection = { ...selection, addons: rest.map((x) => (x === oldId ? newId : x)) };
  write(K_SEL, selection);
  emit();
  return true;
}
/* 调整叠加包顺序（越靠后优先级越高） */
export function moveAddon(id: string, delta: -1 | 1) {
  const a = [...selection.addons];
  const i = a.indexOf(id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= a.length) return;
  [a[i], a[j]] = [a[j], a[i]];
  selection = { ...selection, addons: a };
  write(K_SEL, selection);
  emit();
}
/* 把「选择」提交为「生效」：仅在开新局时调用 */
export function commitSelection() {
  // 功能注释：作者预览中 selection 已指向草稿；禁止写盘，也禁止用库内旧选择盖掉草稿
  if (authorPreviewSelection) {
    applied = authorPreviewSelection;
    emit();
    return;
  }
  applied = { world: selection.world, addons: [...selection.addons] };
  write(K_APPLIED, applied);
  emit();
}
/* 读档：按存档记录的组合激活（不改玩家在管理面板里的「选择」）；缺失的模组自动回退 */
/* 存档的叠加包：娱乐圈拆包前的存档（无 entSplit 标记）自动补上原版玩法扩展包，保证老存档玩法不变 */
export function saveAddons(s: { worldId?: string; addons?: string[]; entSplit?: boolean }): string[] {
  const a = s.addons ?? [];
  // 功能注释：娱乐圈自动补包只给内置娱乐圈旧存档；创作者世界一律只认自己的安装记录
  if (s.entSplit || !shouldAutoAttachEntPacks(s.worldId)) return a;
  return [...ENT_PACK_IDS.filter((id) => !a.includes(id)), ...a];
}
export function activateWorld(worldId: string | undefined, addons: string[] | undefined) {
  // 功能注释：预览期草稿叠加层优先，读档/切局不得把 applied 打回娱乐圈等旧世界
  if (authorPreviewSelection) return;
  const w = worldId && modById(worldId)?.kind === "world" ? worldId : DEFAULT_WORLD;
  const next = { world: w, addons: (addons ?? []).filter((id) => modById(id)?.kind === "addon") };
  if (next.world === applied.world && next.addons.join("|") === applied.addons.join("|")) return;
  applied = next;
  write(K_APPLIED, applied);
  emit();
}
export const selectionPending = () =>
  selection.world !== applied.world || selection.addons.join("|") !== applied.addons.join("|");

/* 导入用户模组 JSON：返回错误列表（空=成功） */
export function importModJson(text: string): { ok: boolean; errors: string[]; mod?: Mod } {
  let raw: unknown;
  try { raw = JSON.parse(text); } catch (e) { return { ok: false, errors: [`JSON 解析失败：${(e as Error).message}`] }; }
  const errors = validateMod(raw);
  if (errors.length) return { ok: false, errors };
  const m = raw as Mod;
  if (builtins().some((b) => b.id === m.id)) return { ok: false, errors: [`id「${m.id}」与内置模组冲突，请改名`] };
  const content = { ...(m.content ?? {}) };
  if ("startMet" in content) {
    const met = normalizeStartMetList(content.startMet);
    if (met?.length) content.startMet = met;
    else delete content.startMet;
  }
  const mod: Mod = { ...m, content, builtin: false };
  userMods = [...userMods.filter((u) => u.id !== mod.id), mod];
  write(K_USER, userMods);
  emit();
  return { ok: true, errors: [], mod };
}
/* 直接保存一个已校验的用户模组（.nmod 导入 / 增量更新用；内置 id 不可覆盖） */
export function upsertUserMod(m: Mod): string[] {
  const errs = validateMod(m);
  if (errs.length) return errs;
  if (builtins().some((b) => b.id === m.id)) return [`id「${m.id}」与内置模组冲突，请改名`];
  // 功能注释：落盘前把 startMet 收成 string[]，避免 AI/旧草稿脏对象再次进库后炸展开
  const content = { ...(m.content ?? {}) };
  if ("startMet" in content) {
    const met = normalizeStartMetList(content.startMet);
    if (met?.length) content.startMet = met;
    else delete content.startMet;
  }
  const mod: Mod = { ...m, content, builtin: false };
  userMods = [...userMods.filter((u) => u.id !== mod.id), mod];
  write(K_USER, userMods);
  emit();
  return [];
}
/* 设定叠加包完整顺序（加载优先级） */
export function setAddonOrder(ids: string[]) {
  selection = { ...selection, addons: ids.filter((x) => selection.addons.includes(x)) };
  write(K_SEL, selection);
  emit();
}
export function removeUserMod(id: string) {
  userMods = userMods.filter((m) => m.id !== id);
  write(K_USER, userMods);
  selection = { world: selection.world === id ? DEFAULT_WORLD : selection.world, addons: selection.addons.filter((x) => x !== id) };
  write(K_SEL, selection);
  emit();
}
/* 导出为 JSON（内置模组的 getter 会被展开成实际数据，可作为新模组的模板） */
export function exportModJson(id: string): string {
  const m = modById(id);
  if (!m) throw new Error(`模组「${id}」不存在`);
  const { builtin: _b, ...rest } = m;
  void _b;
  return JSON.stringify(rest, null, 2);
}
/* 空白模板（「新建模组」下载用） */
export function modTemplate(kind: "world" | "addon"): string {
  const t: Mod = {
    id: kind === "world" ? "my-world" : "my-addon", name: kind === "world" ? "我的世界观" : "我的叠加包", version: "0.1.0", author: "", description: "",
    // 功能注释：叠加包模板不再绑死娱乐圈 ent——否则任何世界都会套用娱乐圈叫法（粉丝 / 艺人 / 片酬）
    kind, dependencies: [],
    content: {
      worldBook: [],
      prompt: {}, terms: {}, features: {},
      ...(kind === "world"
        ? {
            rooms: { start: { name: "起点", desc: "起点", exits: {} } }, startRoom: "start",
            npcs: [{ id: "npc1", name: "某人", role: "身份", kind: "staff", home: "start", roam: [], bio: "", gender: "女", age: 20, requires: [] }],
            // —— 内容槽（全部可省略：基础数值缺省=引擎默认；玩法内容缺省=该功能关闭） ——
            stats: { labels: { yanji: "演技" }, base: {}, order: [] },
            startMoney: 5000, startDate: "2005.01.03", weather: "晴",
            encounters: [{ id: "enc1", personId: "npc1", label: "邂逅名", seed: "交给 AI 演绎的场景种子", once: true, effects: { rel: 5 } }],
            sideQuests: [{ id: "sq1", code: "支线01", title: "支线标题", condition: "触发条件", scene: ["第一段"], continuationKind: "自由续接", continuation: "续接约束" }],
            opening: { title: "序章", paragraphs: ["{name}的故事从这里开始，兜里有 {money} 元。"], cta: "开始" },
            help: { intro: "", docs: [] },
            map: { background: "", photos: {}, hotspots: {} },
            // 建角默认仅有四个系统字段；作品需要的身份、背景等由作者自行添加自定义字段
            creation: { cta: "开启故事" },
            // 养成系统（名气分档 → 建角数值属性分档；头衔 → 玩法 Mod pack-titles，此处不预填）
            weekendActs: [{ id: "freeroam", name: "自由活动", effect: "压力 -6", icon: "", cost: 0, energy: 0, stress: -6 }, { id: "recuperate", name: "彻底休整", effect: "压力 -16", icon: "", cost: 0, energy: 34, stress: -16 }],
            cars: [],
            npcPool: { names: ["路人甲", "路人乙"], directions: [], personalities: [], prefs: [] },
            bills: { weekly: [{ label: "生活费", amount: 500 }], monthly: [{ label: "房租", amount: 2000 }] },
            gigPrices: { fameReq: [0, 45, 120, 230, 410], payBase: [32000, 85000, 175000, 340000, 820000], fameReward: [10, 20, 34, 68, 140], days: [1, 2, 2, 3, 4], energy: [9, 11, 13, 16, 22] },
          }
        : {}),
    },
  };
  return JSON.stringify(t, null, 2);
}

/**
 * 功能注释：术语解析——旧模组 terms 仍可读；玩法类键优先回落到真实配置名，
 * 避免作者只改「叫法」却未改属性 / 通告 / 作品等实际玩法。
 */
function resolveLiveTerm(w: ResolvedWorld, k: TermKey, fallback?: string): string {
  // 功能注释：terms 值可能是非字符串（AI 脏数据），禁止直接 .trim()
  const rawTerm = w.content.terms[k] as unknown;
  const fromTerms = typeof rawTerm === "string" ? rawTerm.trim() : "";
  // 底栏页签 / 提示仍允许 terms 覆盖（编辑器「底栏页签」写入）
  if (k.startsWith("tab") || k.startsWith("hint")) {
    return fromTerms || termFallback(k, fallback);
  }
  // 玩法类：作者写过叫法优先；否则从真实配置推导（禁止再调 liveTerm，否则与 termReader 死循环）
  if (fromTerms) return fromTerms;
  if (w.worldId === "ent" || w.chain.some((m) => (m.dependencies ?? []).includes("ent"))) {
    const entDefault = ENT_PLAY_TERMS[k];
    if (entDefault) return entDefault;
  }
  const slots = w.chain.map((m) => m.content);
  const pickSlot = <T,>(read: (c: ModContent) => T | undefined): T | undefined => {
    for (let i = slots.length - 1; i >= 0; i--) {
      const v = read(slots[i]);
      if (v !== undefined && v !== null && !(typeof v === "string" && !v.trim())) return v;
    }
    return undefined;
  };
  switch (k) {
    case "money": {
      // 功能注释：优先用建角「开局资金」货币名称；再回落自定义货币属性名
      const named = pickSlot((c) => (typeof c.moneyLabel === "string" ? c.moneyLabel.trim() : undefined));
      if (named) return named;
      // 功能注释：customAttrs 可能是 AI 单对象；asModArray 后再 find，禁止 .find / 展开崩术语解析
      const attrs = asModArray<{ id?: string; label?: unknown }>(pickSlot((c) => c.customAttrs));
      const hit = attrs.find((a) => /money|货币|金币|片酬|灵石|零花|现金/i.test(`${a.id ?? ""}${typeof a.label === "string" ? a.label : ""}`));
      // 功能注释：customAttrs.label 可能被 AI 写成对象，禁止 ?.trim()
      const moneyLabel = typeof hit?.label === "string" ? hit.label.trim() : "";
      if (moneyLabel) return moneyLabel;
      // 功能注释：没填货币名时显示「钱」，禁止因旧术语回落「片酬」
      return fallback?.trim() || "钱";
    }
    case "fame": {
      const tiers = pickSlot((c) => c.fameTiers);
      if (tiers?.length) return "名气";
      const labels = pickSlot((c) => c.stats?.labels);
      const fameRaw = labels && (labels as Record<string, unknown>).fame;
      const fameLabel = typeof fameRaw === "string" ? fameRaw.trim() : "";
      if (fameLabel) return fameLabel;
      return termFallback(k, fallback);
    }
    case "gig": {
      const gigs = w.content.gigs;
      if (gigs.length) return "通告";
      return termFallback(k, fallback ?? "工作");
    }
    case "works": {
      if (hasSlot("projects") || pickSlot((c) => c.projects)) return "作品";
      return termFallback(k, fallback);
    }
    case "advance": {
      // 功能注释：关养成时底栏中央固定叫「推进」；开养成才走头衔「晋升」或默认「日程」
      if (!worldGrowEnabled(w)) return fromTerms || "推进";
      const titles = pickSlot((c) => c.titles);
      if (titles?.length) return "晋升";
      return termFallback(k, fallback);
    }
    case "city": {
      const start = w.content.startRoom;
      const room = start ? w.content.rooms[start] : undefined;
      const roomName = typeof room?.name === "string" ? room.name.trim() : "";
      if (roomName) return roomName;
      const locRaw = w.content.locations[0]?.name;
      const loc = typeof locRaw === "string" ? locRaw.trim() : "";
      if (loc) return loc;
      return termFallback(k, fallback);
    }
    case "industry": {
      if (hasSlot("industry") || w.content.features.industryTab !== false) {
        const ind = pickSlot((c) => c.industry);
        if (ind && typeof ind === "object" && "name" in (ind as object) && (ind as { name?: string }).name) {
          return String((ind as { name?: string }).name);
        }
      }
      return termFallback(k, fallback);
    }
    case "celebrity":
    case "fans":
    case "reputation":
      return termFallback(k, fallback);
    default:
      return termFallback(k, fallback);
  }
}

/* —— 引擎读取接口 —— */
export const term = (k: TermKey, fallback?: string): string => resolveLiveTerm(getWorld(), k, fallback);
/**
 * liveTerm 经 termReader 走完整推导；resolveLiveTerm 内部必须用 termFallback，
 * 禁止再调 liveTerm，否则 Maximum call stack size exceeded。
 */
setTermReader((k) => resolveLiveTerm(getWorld(), k as TermKey));
/* 功能开关：未声明=开启（娱乐圈完整玩法为引擎默认） */
/* 依赖内容槽的功能：世界未提供对应内容时自动关闭（界面随之隐藏） */
const FEATURE_NEEDS: Partial<Record<Exclude<keyof FeatureFlags, "phoneApps" | "phoneAppsExtra">, (w: ResolvedWorld) => boolean>> = {
  // 功能注释：声誉舆情 / 形象页——以 features 或已装 pack-image 为准；世界里残留 imageCrisis 内容槽不算开启
  imageCrisis: (w) =>
    w.content.features.imageCrisis === true
    || installedPlayModSlugSet(w.content.playModInstalls).has("pack-image"),
  cars: () => hasSlot("cars"),
  weeklyPaper: () => hasSlot("industry"),
  industryTab: () => hasSlot("industry"),
  career: (w) => w.content.gigs.length > 0 || hasSlot("projects"),
  // 阵营声望：须已添加 pack-faction-rep（未声明 = 关闭；势力只作设定与人物归属）
  factionRep: (w) => w.content.features.factionRep === true,
  pregnancy: (w) => w.content.features.pregnancy === true,
};
export const feature = (k: Exclude<keyof FeatureFlags, "phoneApps" | "phoneAppsExtra">): boolean => {
  const w = getWorld();
  // 功能注释：表白、婚礼、牵线与伴侣加成是游戏本体；旧稿 features 关断不再生效。孕育仍由玩法包开关。
  if (k === "relationsPlay") return true;
  if (w.content.features[k] === false) return false;
  const need = FEATURE_NEEDS[k];
  return need ? need(w) : true;
};
/* 「选择中」的世界（建角页用：尚未提交为生效时也能按所选世界观调整流程） */
export const getSelectedWorld = (): ResolvedWorld => {
  // 功能注释：预览期优先用预览选择；若预览草稿在但选择丢失，仍按草稿 id 解析，避免建角落回「本体」
  if (authorPreviewMod?.kind === "world") {
    const sel = authorPreviewSelection ?? { world: authorPreviewMod.id, addons: [] as string[] };
    return resolve(sel);
  }
  return resolve(authorPreviewSelection ?? selection);
};
/**
 * 功能注释：建角 creation 对象槽——后包可补 cta/文案，但世界本体的 builtin 预设（姓名/性别锁定）始终优先，
 * 禁止被玩法包整槽盖掉导致开局随机名。
 */
function mergeCreationSlot(chain: Mod[]): ContentSlots["creation"] | undefined {
  let out: Record<string, unknown> | undefined;
  for (const mod of chain) {
    const v = mod.content?.creation;
    if (v === undefined || typeof v !== "object" || Array.isArray(v)) continue;
    out = out ? { ...out, ...v } : { ...v };
  }
  if (!out) return undefined;
  const worldBuiltin = chain[0]?.content?.creation?.builtin;
  if (worldBuiltin && typeof worldBuiltin === "object" && !Array.isArray(worldBuiltin)) {
    out = { ...out, builtin: worldBuiltin };
  }
  return out as ContentSlots["creation"];
}
/** 读「当前选中（尚未开局）」世界的内容槽：封面在开局前展示，取选中的世界 + 叠加包 */
export function selectedSlot<K extends SlotKey>(k: K): ContentSlots[K] | undefined {
  const chain = getSelectedWorld().chain;
  if (k === "creation") return mergeCreationSlot(chain) as ContentSlots[K] | undefined;
  for (let i = chain.length - 1; i >= 0; i--) {
    const v = (chain[i].content as ContentSlots)[k];
    if (v !== undefined) return v;
  }
  return undefined;
}
export const selectedFeature = (k: Exclude<keyof FeatureFlags, "phoneApps" | "phoneAppsExtra">): boolean => getSelectedWorld().content.features[k] !== false;
export const selectedTerm = (k: TermKey, fallback?: string): string => resolveLiveTerm(getSelectedWorld(), k, fallback);
/** 当前世界手机应用配置（合并后） */
export const worldPhoneAppsCfg = () => getWorld().content.phoneAppsCfg;
/** 作品默认手机桌面背景（未声明则玩家/引擎默认） */
export const worldPhoneHomeWallpaper = () => getWorld().content.phoneHomeWallpaper;
/** 作品选了古风通讯皮肤「传讯」 */
/** 古风「传讯」开关：编辑器显式选择优先；未选时按世界题材判断，与通讯品牌（标题）保持一致 */
export const worldPhoneCommSkinSet = () => {
  const w = getWorld();
  const set = w.content.phoneCommSkin;
  if (set === "chuanxun") return true;
  if (set === "lvxin") return false;
  return resolveWorldCommsBrand(w.chain).skin === "letter";
};
/** 模组底栏配置：新局写入存档 navTabs / navSize */
export const worldNavTabs = () => getWorld().content.navTabs;
export const worldNavSize = () => getWorld().content.navSize;
/* 手机应用商店自带的 App：属于手机，不受世界观 / 模组控制，任何世界都可在商店获取 */
const STORE_APPS = new Set(["xianyu", "mail", "appstore", "settings"]);
export const phoneAppAllowed = (id: string): boolean => {
  const cfg = getWorld().content.phoneAppsCfg;
  if (STORE_APPS.has(id)) return true;
  if (id === "bosspin" && !feature("career")) return false;
  // 功能注释：平台应用表驱动后，商店可装任意已上架 appId；作品 cfg 只表示开局预装，不拦截商店
  if (cfg != null && Array.isArray(cfg)) return true;
  // 旧白名单：未写 phoneAppsCfg 的模组
  const { phoneApps: list, phoneAppsExtra } = getWorld().content.features;
  return !list || list.includes(id) || !!phoneAppsExtra?.includes(id);
};
export const getWorldBookSeed = () => getWorld().content.worldBook.map((e) => ({ ...e, keywords: asModArray<string>(e.keywords) }));
export const getWorldRuleDims = () => {
  const dims = getWorld().content.worldRules;
  if (!Array.isArray(dims) || !dims.length) return WORLD_RULE_DIMS;
  // 功能注释：已下线「子嗣继承权」；旧模组 / 脏数据若仍带 inherit，直接丢弃，避免开局页再现
  const ok = dims.map(normalizeWorldRuleDim).filter((d): d is WorldRuleDim => !!d && d.id !== "inherit");
  if (!ok.length) return WORLD_RULE_DIMS;
  // 功能注释：AI 常把读心/案件等叙事规则整表顶掉恋爱生育；社会维始终保留，同 id 可覆盖，额外维追加
  const stdIds = new Set(WORLD_RULE_DIMS.map((d) => d.id));
  const byId = new Map(WORLD_RULE_DIMS.map((d) => [d.id, d] as const));
  for (const d of ok) byId.set(d.id, d);
  const extras = ok.filter((d) => !stdIds.has(d.id));
  return [...WORLD_RULE_DIMS.map((d) => byId.get(d.id)!), ...extras];
};

/**
 * 功能注释：世界规则维度规整——AI / 旧数据常把选项写成纯字符串、或用 name/text 代替 label、缺 id。
 * 不规整时所有选项 id 都是 undefined，界面会把每个按钮都当「已选中」涂黑且没有文字（建角页三条黑条）。
 */
function normalizeWorldRuleDim(raw: unknown): WorldRuleDim | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  const txt = (...vs: unknown[]) => { for (const v of vs) if (typeof v === "string" && v.trim()) return v.trim(); return ""; };
  const seen = new Set<string>();
  const options = (Array.isArray(d.options) ? d.options : []).map((o) => {
    if (typeof o === "string") return o.trim() ? { id: o.trim(), label: o.trim() } : null;
    if (!o || typeof o !== "object") return null;
    const r = o as Record<string, unknown>;
    const label = txt(r.label, r.name, r.text, r.title, r.id, r.value);
    const id = txt(r.id, r.value, r.key) || label;
    return id && label ? { ...r, id, label, desc: txt(r.desc, r.description, r.hint) || undefined } : null;
  }).filter((o): o is NonNullable<typeof o> => !!o && !seen.has(o.id) && !!seen.add(o.id)) as WorldRuleDim["options"];
  if (!options.length) return null;
  const label = txt(d.label, d.name, d.title, d.id) || "规则";
  const id = txt(d.id, d.key) || label;
  const def = options.some((o) => o.id === d.def) ? String(d.def) : options[0].id;
  return { ...(d as object), id, label, hint: txt(d.hint, d.desc) , def, options } as WorldRuleDim;
}
/* 存档里的「自建地点」（地图编辑器添加 / 文本解析 / 公共地图）：叠加在世界观房间之上，与原地点双向连通 */
export type RuntimeSpot = { id: string; name: string; desc?: string; link?: string };
let runtime: { spots: RuntimeSpot[]; world?: ResolvedWorld; rooms?: Record<string, RoomContent>; locs?: MapLocation[] } = { spots: [] };
export function setRuntimeSpots(spots: RuntimeSpot[]) { runtime = { spots }; }
function overlay() {
  const w = getWorld();
  if (runtime.world !== w || !runtime.rooms) {
    const rooms: Record<string, RoomContent> = { ...w.content.rooms };
    const locs = [...w.content.locations];
    const ids = new Set(Object.keys(rooms));
    for (const sp of runtime.spots) {
      if (ids.has(sp.id)) continue;
      rooms[sp.id] = { name: sp.name, desc: sp.desc ?? "", exits: {} };
      locs.push({ id: sp.id, name: sp.name, icon: "", func: sp.desc?.slice(0, 18) || "自建地点", tier: "P1", action: "", hint: "" });
    }
    runtime = { ...runtime, world: w, rooms, locs };
  }
  return runtime as Required<typeof runtime>;
}
/** 自建地点的额外连线（无方向） */
export function runtimeLinks(id: string): string[] {
  const out: string[] = [];
  for (const sp of runtime.spots) {
    const link = sp.link && sp.link in overlay().rooms ? sp.link : getWorldStartRoom();
    if (sp.id === id && link !== id) out.push(link);
    else if (link === id) out.push(sp.id);
  }
  return out;
}
export const getWorldRooms = () => overlay().rooms;
/** 功能注释：作品大地图列表（含生图/上传的 bg）；缺省时 ensure 出主地图 */
export const getWorldMaps = () => {
  const c = getWorld().content;
  return ensureWorldMaps(c.rooms, c.worldMaps).worldMaps;
};
export const getWorldNpcs = () => getWorld().content.npcs;
export const getWorldGigs = () => getWorld().content.gigs;
export const getWorldEvents = () => getWorld().content.events;
export const getWorldIncome = () => getWorld().content.income;
/**
 * 功能注释：总养成开关关闭时局内不跑玩法规则，避免关养成仍触发每周/每天判定。
 */
export const getWorldGameRules = () => (worldGrowEnabled() ? getWorld().content.gameRules : []);

/**
 * 功能注释：从合并链拼出养成判定用内容；总开关关 → 底栏改「推进」、不打开日程板。
 * 可传入指定 ResolvedWorld（术语解析预览用）；默认读当前生效世界。
 */
export function worldGrowEnabled(w: ResolvedWorld = getWorld()): boolean {
  const merged: GrowContentLike = {};
  for (const mod of w.chain) {
    const c = mod.content;
    if (c.growModules) merged.growModules = { ...(merged.growModules ?? {}), ...c.growModules };
    if (c.trainings?.length) merged.trainings = c.trainings;
    if (c.sideJobs?.length) merged.sideJobs = c.sideJobs;
    if (c.weekendActs?.length) merged.weekendActs = c.weekendActs;
    if (c.bills) merged.bills = c.bills;
    if (c.income?.length) merged.income = c.income;
    if (c.gameRules?.length) merged.gameRules = c.gameRules;
    if (c.tuning) merged.tuning = { ...(merged.tuning ?? {}), ...c.tuning };
  }
  return isGrowEnabled(merged);
}
export const getWorldStorylines = () => getWorld().content.storylines;
export const getWorldSidelines = () => getWorld().content.sidelines;
export const getWorldLookRules = () => getWorld().content.lookRules;
export const getWorldFixedEvents = () => getWorld().content.fixedEvents;
/** 功能注释：定日固定事件 id → 日期（YYYY.MM.DD），给主线「等到…」文案用 */
export const getWorldEventDates = (events = getWorld().content.fixedEvents): Record<string, string> => {
  const out: Record<string, string> = {};
  for (const ev of events ?? []) {
    if (ev?.time?.kind === "date" && ev.time.date) out[ev.id] = ev.time.date;
  }
  return out;
};
export const getWorldEndings = () => getWorld().content.endings;
export const getWorldTimeLimit = () => getWorld().content.timeLimit;
export const getWorldGradeDims = () => getWorld().content.gradeDims;
export const getWorldId = () => getWorld().worldId;
export const getWorldLocations = () => overlay().locs;
export const getWorldStartMet = () => normalizeStartMetList(getWorld().content.startMet) ?? [];
/* 功能注释：开局地点只认作品显式配置；禁止回落 apartment 或地点列表第一项。 */
export function getWorldStartRoom(): string {
  const c = getWorld().content;
  if (c.startRoom && c.startRoom in c.rooms) return c.startRoom;
  return "";
}

/* —— 派生索引（按生效世界缓存） —— */
type Derived = { personById: Record<string, PersonContent>; items: RoomItem[]; itemById: Map<string, RoomItem> };
const derivedCache = new WeakMap<ResolvedWorld, Derived>();
function derived(): Derived {
  const w = getWorld();
  let d = derivedCache.get(w);
  if (!d) {
    const items: RoomItem[] = [];
    const seen = new Set<string>();
    // 功能注释：AI 可能把 room.items 写成对象 / 混入空条目；asModArray + 判空，禁止物品索引整体崩
    const add = (it: RoomItem | null | undefined) => { if (it && typeof it.id === "string" && !seen.has(it.id)) { seen.add(it.id); items.push(it); } };
    for (const r of Object.values(w.content.rooms)) for (const it of asModArray<RoomItem>(r?.items)) add(it);
    for (const it of w.content.items) add(it);
    d = { personById: Object.fromEntries(w.content.npcs.map((p) => [p.id, p])), items, itemById: new Map(items.map((i) => [i.id, i])) };
    derivedCache.set(w, d);
  }
  return d;
}
export const worldPersonById = (id: string): PersonContent | undefined => derived().personById[id];
export const getWorldItems = (): RoomItem[] => derived().items;
export const worldItemById = (id: string): RoomItem | undefined => derived().itemById.get(id);

/** 功能注释：物品来自合并链里的哪个包（后包覆盖前包，取最后声明者；世界自带的返回世界） */
function itemOwner(id: string): Mod | undefined {
  const chain = getWorld().chain;
  for (let i = chain.length - 1; i >= 0; i--) {
    const c = chain[i].content ?? {};
    if (asModArray<{ id?: string }>(c.items).some((x) => x?.id === id)) return chain[i];
    for (const r of Object.values(c.rooms ?? {})) if (asModArray<{ id?: string }>(r?.items).some((x) => x?.id === id)) return chain[i];
  }
  return undefined;
}

/** 功能注释：存档物品备忘用——当前世界能解析到的物品名字 / 图标 / 来源包 */
export function worldItemMemo(id: string): ItemMemoEntry | undefined {
  const it = worldItemById(id);
  if (!it) return undefined;
  const owner = itemOwner(id);
  const isAddon = owner && owner.kind === "addon";
  return {
    name: typeof it.name === "string" ? it.name : id,
    ...(it.icon ? { icon: it.icon } : {}),
    ...(typeof it.desc === "string" && it.desc ? { desc: it.desc.slice(0, 200) } : {}),
    ...(isAddon ? { mod: owner.id, modName: owner.name } : {}),
  };
}

/** 功能注释：本局合并链里玩法包的版本快照（开局写进存档，读档对比） */
export const currentModStamp = (): ModStampEntry[] => stampFromChain(getWorld().chain);
export const worldRoom = (id: string): RoomContent | undefined => getWorld().content.rooms[id];
export const worldItemsOfRoom = (id: string): RoomItem[] => asModArray<RoomItem>(worldRoom(id)?.items).filter(Boolean);
/* 各层子地点的活动互相独立；勾了「沿用父地点」时逐层向上叠加（去重、防环） */
export const worldActivitiesOfRoom = (id: string): RoomActivity[] => {
  const out: RoomActivity[] = [];
  const seen = new Set<string>();
  let cur: string | undefined = id;
  while (cur && !seen.has(cur)) {
    seen.add(cur);
    const r = worldRoom(cur);
    if (!r) break;
    for (const a of asModArray<RoomActivity>(r.activities)) if (a && !out.some((x) => x.id === a.id)) out.push(a);
    cur = r.inheritEvents ? r.parent : undefined;
  }
  return out;
};
export const worldIntroOf = (id: string): string | undefined => worldRoom(id)?.intro;
export const worldLocOf = (id: string): MapLocation | undefined => getWorldLocations().find((l) => l.id === id);

/* —— 活视图：形如常量、实则每次访问都读当前生效世界（供旧代码以最小改动接入）。
 * 只在函数体内访问，切勿在模块顶层求值（避免循环依赖下的 TDZ）。 —— */
export const LIVE_PEOPLE: PersonContent[] = liveArray(() => getWorldNpcs());
export const LIVE_PERSON_BY_ID: Record<string, PersonContent> = liveRecord<Record<string, PersonContent>>(() => derived().personById);
export const LIVE_ROOMS: Record<string, RoomContent> = liveRecord<Record<string, RoomContent>>(() => getWorldRooms());
export const LIVE_ITEMS: RoomItem[] = liveArray(() => getWorldItems());
export const LIVE_GIGS: Gig[] = liveArray(() => getWorldGigs());
export const LIVE_LOCATIONS: MapLocation[] = liveArray(() => getWorldLocations());

/* AI 提示：系统提示词整段作开篇（旧模组仍由 gmIntro / worldIntro / 口吻并入） */
export function getWorldPromptHeader(fallback = ""): string {
  return readScriptTone(getWorld().content.prompt) || fallback;
}
/* 取提示片段（未声明 → fallback） */
export function promptFrag<K extends keyof PromptFragments>(k: K, fallback: NonNullable<PromptFragments[K]>): NonNullable<PromptFragments[K]> {
  return (getWorld().content.prompt[k] ?? fallback) as NonNullable<PromptFragments[K]>;
}
export function getWorldPromptFragment(): string {
  const p = getWorld().content.prompt;
  // 功能注释：基调（含旧三字段并入）已在 header；此处只追加仍独立的术语 / 补充规则
  const parts = [
    p.terminology && `【术语】\n${p.terminology}`,
    p.extraRules && `【补充规则】\n${p.extraRules}`,
  ].filter(Boolean);
  return parts.length ? `${parts.join("\n\n")}\n\n` : "";
}
export const getOpeningDirective = (fallback: string): string => getWorld().content.prompt.openingDirective ?? fallback;

/* React 订阅：模组变化时重渲染 */
export function useMods() {
  useSyncExternalStore(subscribeMods, () => version);
  return { world: getWorld(), selection, applied, mods: allMods(), pending: selectionPending() };
}

/* 当前世界观是否配置了工作委托（通告等）系统 */
export const hasWorldGigs = (): boolean => (getWorld().content.gigs?.length ?? 0) > 0;
/** 功能注释：没装通告 / 影视 / 行业时，叙事不得再套经纪、试镜、名气这套演艺圈 */
export function entertainmentPlayOn(): boolean {
  return feature("career") || feature("industryTab") || feature("weeklyPaper") || hasWorldGigs();
}
