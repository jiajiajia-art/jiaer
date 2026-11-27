import { feature } from "../mods/registry";
import { IconChevronDown, IconChevronUp, IconDice } from "../lib/icons";
import { TIME_UNIT_LABEL, CMP_OPS, cmpSym, type CmpOp } from "../lib/types";
import { useEffect, useState } from "react";
import AiEventWriter from "./AiEventWriter";
import { useGame } from "../store/gameCtx";
import { liveFactions } from "../game/factions";
import { condBrief, effectBrief } from "./ruleText";
import { TriggerEditor, CondLogic } from "./EventAdvanced";
import { TRIGGER_LABEL, eventToWorldBook } from "../game/eventTriggers";
import { loadTemplates, saveTemplate, removeTemplate, fromTemplate, type EventTemplate } from "../game/eventTemplates";
import type { FixedEvent, FixedCond, FixedEffect, FixedEventTime, QuestState, Sideline, SideState, Storyline } from "../lib/types";
import { PERIODIC_TIME } from "../lib/types";
import { STAT_ORDER, STAT_LABELS, type StatKey } from "../game/data";
import { resolveAttrRef, type ValueSrc } from "../game/valueSources";
import { LIVE_LOCATIONS as LOCATIONS, getWorldEvents, getWorldEventGroups, getWorldSidelines, getWorldStorylines } from "../mods/registry";
import { SIDE_STATE_LABEL } from "../lib/sidelines";
import { LIVE_PEOPLE as PEOPLE, LIVE_ITEMS as ALL_ITEMS, allMods } from "../mods/registry";
import { FIXED_METRICS, RANDOM_CHANCE, randomGroupIds, QUEST_STATE_LABEL, usesRandomEventPool } from "../game/fixedEvents";
import { LIBRARY_KINDS, type LibraryGroup, type LibraryKind } from "../game/eventLibrary";
import { resolveModEventLibrary } from "../game/resolveEventLibrary";
import { EmptyState, ScopeBanner, SearchBox, matches, useConfirm } from "./EditorKit";
import { AuditBadge, AuditBar, AuditList, auditDomId } from "./EditorKit";
import { auditGame, auditStory, issuesAt } from "../game/refAudit";
import AudioPicker from "./AudioPicker";
import ModExportPicker, { ArgsEditor, exportOptions, firstExport } from "./ModExportPicker";
import { buildQuestOpts, type QuestOpt } from "../lib/questOpts";
import { useDraftRefs } from "./draftRefsContext";
import { draftRefDefaults, type DraftRefs } from "../lib/draftRefs";
/* 固定事件编辑器：创作者预设剧本桥段。满足条件后由代码判定触发，再交 AI 演绎。
 * 只有「编辑」「预览」两种模式：编辑可见全部事件；预览只见玩家已实际触发的事件。
 * 未触发的事件对玩家与 AI 完全隐藏——不进任务列表、不上地图、不入记忆、不写剧情志。
 * 功能注释：模组编辑的「事件库」只认本作品 content.events / eventGroups，禁止回退到当前生效世界（娱乐圈 123 条）。 */

const uid = () => `fx_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const newEvent = (): FixedEvent => ({ id: uid(), name: "", prompt: "", once: true });



/* 条件切换类型时的默认值：始终指向一个已存在的库项，杜绝手填不存在的字段。
 * 功能注释：refs 传入（模组编辑器草稿）时只取本作品的人物/地点/物品/属性，没有就留空不预选，
 * 绝不回退 LIVE_*（娱乐圈）；refs 缺省才是游玩态，读当前生效世界。 */
export function defaultCond(kind: FixedCond["kind"], refs?: DraftRefs | null): FixedCond {
  const d = refs ? draftRefDefaults(refs) : null;
  switch (kind) {
    case "stat": return { kind: "stat", key: d ? d.stat : STAT_ORDER[0], op: "gte", value: 100 };
    case "metric": return { kind: "metric", key: d ? d.metric : FIXED_METRICS[0].key, op: "gte", value: 10 };
    case "rel": return { kind: "rel", key: d ? d.rel : PEOPLE[0]?.id ?? "", op: "gte", value: 20 };
    case "location": return { kind: "location", key: d ? d.location : LOCATIONS[0]?.id ?? "" };
    case "item": return { kind: "item", key: d ? d.item : ALL_ITEMS[0]?.id ?? "" };
    case "event": return { kind: "event", key: "" };
    case "time": return { kind: "time", unit: "year", op: "gte", value: 1 };
    case "date": return { kind: "date", op: "gte", date: "" };
    case "flag": return { kind: "flag", key: "", op: "gte", value: 1 };
    case "clock": return { kind: "clock", from: "22:00", to: "06:00" };
    case "quest": return { kind: "quest", key: d ? "" : getWorldStorylines()?.[0]?.id ?? "", state: "done" };
    case "side": return { kind: "side", key: d ? "" : getWorldSidelines()?.[0]?.id ?? "", state: "done" };
    case "faction": return { kind: "faction", key: d ? d.faction : liveFactions()[0]?.id ?? "", op: "gte", value: 25 };
    case "visited": return { kind: "visited", key: d ? d.location : LOCATIONS[0]?.id ?? "" };
    case "npcFaction": return { kind: "npcFaction", faction: d ? d.faction : liveFactions()[0]?.id ?? "" };
    case "factionTerritory": return { kind: "factionTerritory", faction: d ? d.faction : liveFactions()[0]?.id ?? "" };
    case "relSet": return { kind: "relSet", keys: d ? d.relSet : PEOPLE.slice(0, 2).map((p) => p.id), op: "gte", value: 50 };
    case "memory": return { kind: "memory", key: "" };
    case "flagSet": return { kind: "flagSet", key: "", exists: true };
    /* 功能注释：新建括号子组时预塞一条条件，避免空组占位又触发「可以删掉」提醒 */
    case "group": return { kind: "group", match: "any", conds: [defaultCond("flag", refs)] };
    case "modVar": { const m = firstExtMod("vars"); return { kind: "modVar", mod: m?.id ?? "", key: m?.ext?.vars?.[0]?.key ?? "", op: "gte", value: 1 }; }
    case "modCfg": { const m = firstExtMod("config"); return { kind: "modCfg", mod: m?.id ?? "", key: m?.ext?.config?.[0]?.key ?? "", op: "eq", value: 1 }; }
    case "modCond": { const m = firstExtMod("conds"); return { kind: "modCond", mod: m?.id ?? "", id: m?.ext?.conds?.[0]?.id ?? "" }; }
  }
}

/* 主线条件可选项：主线本身 + 各节点（可选目标单独标注） */
export type { QuestOpt };
/** 功能注释：AI/脏稿常缺 nodes；经 buildQuestOpts 防御，避免创建世界编辑器 reading 'map' */
export const questOpts = (lines: Storyline[] | undefined = getWorldStorylines()): QuestOpt[] =>
  buildQuestOpts(lines);
/* 支线条件可选项：每条支线一项 */
export const sideOpts = (lines: Sideline[] | undefined = getWorldSidelines()): QuestOpt[] =>
  (lines ?? []).map((l) => ({ id: l.id, label: `支线·${l.name || l.id}` }));
/** 功能注释：效果默认值；refs 规则同 defaultCond（草稿只取本作品、空则不预选）。 */
export function defaultEffect(kind: FixedEffect["kind"], refs?: DraftRefs | null): FixedEffect {
  const d = refs ? draftRefDefaults(refs) : null;
  switch (kind) {
    case "stat": return { kind: "stat", key: d ? d.stat : STAT_ORDER[0], delta: 10 };
    case "metric": return { kind: "metric", key: d ? d.metric : FIXED_METRICS[0].key, delta: 5 };
    case "rel": return { kind: "rel", key: d ? d.rel : PEOPLE[0]?.id ?? "", delta: 5 };
    case "addItem": return { kind: "addItem", key: d ? d.item : ALL_ITEMS[0]?.id ?? "" };
    case "removeItem": return { kind: "removeItem", key: d ? d.item : ALL_ITEMS[0]?.id ?? "" };
    case "unlockLocation": return { kind: "unlockLocation", key: d ? d.location : LOCATIONS[0]?.id ?? "" };
    case "flag": return { kind: "flag", key: "", delta: 1 };
    case "faction": return { kind: "faction", key: d ? d.faction : liveFactions()[0]?.id ?? "", delta: 10 };
    case "memory": return { kind: "memory", key: "" };
    case "modVar": { const m = firstExtMod("vars"); return { kind: "modVar", mod: m?.id ?? "", key: m?.ext?.vars?.[0]?.key ?? "", delta: 1 }; }
    case "modAction": { const m = firstExtMod("actions"); return { kind: "modAction", mod: m?.id ?? "", id: m?.ext?.actions?.[0]?.id ?? "" }; }
    case "modCall": { const x = firstExport("actions"); return { kind: "modCall", mod: x?.mod ?? "", id: x?.id ?? "" }; }
    case "modEmit": return { kind: "modEmit", event: "" };
    case "audio": return { kind: "audio", op: "play" };
  }
}
/** 功能注释：编辑面板里「新建条件/效果」统一走这里——在模组编辑器内自动带上当前表单的引用池。 */
export function useDraftDefaults() {
  const refs = useDraftRefs();
  return {
    cond: (kind: FixedCond["kind"]) => defaultCond(kind, refs),
    effect: (kind: FixedEffect["kind"]) => defaultEffect(kind, refs),
  };
}
/* 功能扩展 MOD：仅当库里真有带 vars/config/conds/actions 的扩展包时，条件/效果下拉才露出对应项 */
const extMods = () => allMods().filter((m) => m.ext);
const firstExtMod = (k: "vars" | "config" | "conds" | "actions") => extMods().find((m) => m.ext?.[k]?.length);
const hasExtList = (k: "vars" | "config" | "conds" | "actions") => extMods().some((m) => !!m.ext?.[k]?.length);
function ModRefPicker({ mod, value, list, onChange }: { mod: string; value: string; list: "vars" | "config" | "conds" | "actions"; onChange: (mod: string, v: string) => void }) {
  const mods = extMods().filter((m) => m.ext?.[list]?.length);
  const m = mods.find((x) => x.id === mod);
  const opts = (m?.ext?.[list] ?? []).map((d) => ("key" in d ? { v: d.key, l: d.label || d.key } : { v: d.id, l: d.label || d.id }));
  if (!mods.length) {
    return (
      <span className="rounded-lg border border-dashed border-coral/40 bg-coral/5 px-2 py-1 text-[11px] leading-snug text-coral">
        当前没有可用的功能扩展 MOD。请改用「已触发事件 / 属性 / 已过时间」等常用条件，或点右侧删除本行。
      </span>
    );
  }
  return (
    <>
      <select className={selCls} value={mod} aria-label="功能扩展 MOD" onChange={(e) => { const nm = mods.find((x) => x.id === e.target.value); const d = nm?.ext?.[list]?.[0]; onChange(e.target.value, d ? ("key" in d ? d.key : d.id) : ""); }}>
        {!m && <option value={mod}>{mod ? `未安装：${mod}` : "（请选择扩展 MOD）"}</option>}
        {mods.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
      <select className={selCls} value={value} aria-label="扩展项" onChange={(e) => onChange(mod, e.target.value)}>
        {!opts.some((o) => o.v === value) && <option value={value}>{value ? `已失效：${value}` : "（请选择）"}</option>}
        {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </>
  );
}

/* 功能注释：「主角属性」与「指标」合并成一个属性下拉——作者只关心“哪个属性”，不必分清引擎内部 stat / metric。
 * 选项来自当前作品属性池（非娱乐圈作品不含演技等八维）；按分组显示。 */
type AttrOpt = { kind: "stat" | "metric"; key: string; label: string; group: string };
function attrOptsOf(srcs?: ValueSrc[]): AttrOpt[] {
  return srcs
    ? srcs.map((x) => ({ kind: x.kind, key: x.key, label: x.label, group: x.group }))
    : // 功能注释：游玩态备用列表同样不列内置属性：只给作品属性（c:）+ 货币
      FIXED_METRICS.filter((m) => m.key.startsWith("c:") || m.key === "money")
        .map((m) => ({ kind: "metric" as const, key: m.key, label: m.label, group: "" }));
}
function AttrPicker({ kind, attrKey, opts, attrs, onPick }: {
  kind: "stat" | "metric";
  attrKey: string;
  opts: AttrOpt[];
  attrs?: { id?: unknown; label?: unknown }[];
  onPick: (kind: "stat" | "metric", key: string) => void;
}) {
  const has = opts.some((o) => o.kind === kind && o.key === attrKey);
  // 功能注释：AI 写错类型（stat:observation）时自动对回作品属性 metric:c:observation，并写回数据
  const fixed = has ? null : resolveAttrRef(kind, attrKey, attrs);
  const fixedOk = !!fixed && opts.some((o) => o.kind === fixed.kind && o.key === fixed.key);
  useEffect(() => {
    if (fixed && fixedOk) onPick(fixed.kind, fixed.key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, attrKey, fixedOk]);
  const value = fixedOk ? `${fixed!.kind}:${fixed!.key}` : `${kind}:${attrKey}`;
  const groups = [...new Set(opts.map((o) => o.group))];
  const optEl = (o: AttrOpt) => <option key={`${o.kind}:${o.key}`} value={`${o.kind}:${o.key}`}>{o.label}</option>;
  return (
    <select
      className={`${selCls} min-w-0 max-w-[7.5rem]`}
      value={value}
      aria-label="属性"
      onChange={(e) => {
        const i = e.target.value.indexOf(":");
        onPick(e.target.value.slice(0, i) as "stat" | "metric", e.target.value.slice(i + 1));
      }}
    >
      {!has && !fixedOk && <option value={value}>{attrKey ? `已失效：${attrKey}` : "（请选择）"}</option>}
      {groups.length > 1
        ? groups.map((g) => <optgroup key={g} label={g || "其它"}>{opts.filter((o) => o.group === g).map(optEl)}</optgroup>)
        : opts.map(optEl)}
    </select>
  );
}

const selCls = "max-w-[10rem] shrink rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12.5px] text-ink";
/** 功能注释：计数器名候选（datalist）；编辑器统一渲染一份，条件 / 效果输入框共用，避免名字写错对不上 */
export const COUNTER_LIST_ID = "author-counter-names";
export function collectCounterNames(...sources: unknown[]): string[] {
  const out = new Set<string>(["高压天数"]);
  const walk = (x: unknown): void => {
    if (Array.isArray(x)) { x.forEach(walk); return; }
    if (!x || typeof x !== "object") return;
    const o = x as Record<string, unknown>;
    if (o.kind === "flag" && typeof o.key === "string" && o.key.trim() && !o.key.startsWith("chain:")) out.add(o.key.trim());
    for (const v of Object.values(o)) if (v && typeof v === "object") walk(v);
  };
  sources.forEach(walk);
  return [...out];
}
export function CounterNamesList({ names }: { names: string[] }) {
  return <datalist id={COUNTER_LIST_ID}>{names.map((n) => <option key={n} value={n} />)}</datalist>;
}
/* 功能注释：条件数值框要 shrink-0，且压住浏览器 number 步进器的最小宽度，避免「属性 ≥」在第一行、数值单独掉第二行 */
const numCls = "w-14 min-w-[3.25rem] shrink-0 rounded-lg border border-line bg-paper-2 px-1.5 py-1 text-[12.5px] tabular-nums text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";

/* value/onChange 传入时为「模组编辑器」模式：编辑模组预设剧本（开新局写入），不碰当前存档。
 * libraryEvents / libraryGroups：本作品事件库；模组模式禁止回退 getWorldEvents（娱乐圈预设）。 */
export default function FixedEventsPanel({ value, storylines, sidelines, libraryEvents, libraryGroups, worldContext, onChange }: {
  value?: FixedEvent[];
  storylines?: Storyline[];
  sidelines?: Sideline[];
  libraryEvents?: FixedEvent[];
  libraryGroups?: LibraryGroup[];
  /** 功能注释：模组编辑器传入本作品标题/设定/地点人物，供 AI 帮写贴合世界观 */
  worldContext?: import("../lib/aiFixedEvents").AiFixedEventsWorldContext;
  onChange?: (v: FixedEvent[]) => void;
} = {}) {
  const modMode = !!onChange;
  const draftRefs = useDraftRefs();
  const draftDefaults = useDraftDefaults();
  const { game, setFixedEvents, setRandomGroups, setWorldBook } = useGame();
  const [tpls, setTpls] = useState<EventTemplate[]>(() => loadTemplates());
  const [toast, setToast] = useState("");
  const [mode, setMode] = useState<Mode>("edit");
  const [openId, setOpenId] = useState<string | null>(null);
  const [libOpen, setLibOpen] = useState<string | null>(null);
  const [libKind, setLibKind] = useState<LibraryKind | "all">("all");
  const [q, setQ] = useState("");
  const [confirm, confirmEl] = useConfirm();
  if (!game && !modMode) return null;

  const events = (modMode ? value : game?.fixedEvents) ?? [];
  // 功能注释：模组模式只用本作品库（可空）；游玩态才读当前世界，避免新建作品带回娱乐圈预设
  const lib = modMode
    ? resolveModEventLibrary(libraryEvents, libraryGroups)
    : { events: getWorldEvents(), groups: getWorldEventGroups() };
  /* 模组编辑器必须用当前草稿的剧情线选项，避免条件误引用正在游玩的世界。 */
  const quests = questOpts(modMode ? (storylines ?? []) : storylines);
  const sides = sideOpts(modMode ? (sidelines ?? []) : sidelines);
  const fired = new Set(modMode ? [] : game?.sim.eventsFired ?? []);
  // 填错就提示：失效引用 / 死循环 / 无人激活 / 空提示词
  // 功能注释：模组编辑器按「草稿」审计——人物/地点/物品只认当前表单（来自 draftRefs / worldContext），
  // 不再 skip 掉这几类引用；游玩态才读存档与当前世界。
  const draftPeople = draftRefs?.people ?? worldContext?.npcs ?? [];
  const draftRooms = draftRefs?.rooms ?? worldContext?.rooms ?? [];
  const draftItems = draftRefs?.items ?? [];
  const audit = modMode || !game
    ? auditStory({
      draft: true, events, storylines: storylines ?? [], sidelines: sidelines ?? [],
      npcIds: draftPeople.map((p) => p.id), roomIds: draftRooms.map((r) => r.id), itemIds: draftItems.map((i) => i.id),
      people: draftPeople, factions: draftRefs?.factions?.map((f) => ({ id: f.id, name: f.name, members: [] })),
      skip: ["flag"],
    })
    : auditGame(game, { events });
  const evIssues = audit.issues.filter((x) => x.at?.startsWith("event:"));
  const personName = (id: string) => (modMode ? draftPeople : PEOPLE).find((p) => p.id === id)?.name ?? id;
  const itemName = (id: string) => (modMode ? draftItems : ALL_ITEMS).find((i) => i.id === id)?.name ?? id;
  const locName = (id: string) => (modMode ? draftRooms : LOCATIONS).find((l) => l.id === id)?.name ?? id;

  const save = (next: FixedEvent[]) => (onChange ? onChange(next) : setFixedEvents(next));
  const patch = (id: string, part: Partial<FixedEvent>) => save(events.map((e) => (e.id === id ? { ...e, ...part } : e)));
  const add = () => { const ev = newEvent(); save([...events, ev]); setOpenId(ev.id); };
  const addFromTpl = (t: EventTemplate) => { const ev = fromTemplate(t, newEvent().id); save([...events, ev]); setOpenId(ev.id); };
  const flash = (m: string) => { setToast(m); window.setTimeout(() => setToast(""), 2200); };
  /* 写进当前存档的世界书：同 id 的线索条目会被更新，其他条目原样保留 */
  const toWorldBook = (ev: FixedEvent) => {
    if (!game) return;
    const list = game.worldBook ?? [];
    const entry = eventToWorldBook(ev, 100);
    const i = list.findIndex((w) => w.id === entry.id);
    setWorldBook(i < 0 ? [...list, entry] : list.map((w, j) => (j === i ? { ...w, title: entry.title, keywords: entry.keywords, content: entry.content } : w)));
    flash(i < 0 ? "已作为剧情线索写入世界书" : "已更新世界书里的剧情线索");
  };
  const remove = async (id: string) => {
    const name = events.find((e) => e.id === id)?.name || "未命名事件";
    if (!(await confirm(`确定删除事件「${name}」？此操作不可撤销。`))) return;
    save(events.filter((e) => e.id !== id)); if (openId === id) setOpenId(null); };

  const move = (id: string, d: number) => {
    const i = events.findIndex((e) => e.id === id), j = i + d;
    if (i < 0 || j < 0 || j >= events.length) return;
    const next = [...events]; [next[i], next[j]] = [next[j], next[i]]; save(next);
  };

  /* 触发时间摘要（编辑态展示） */
  const timeText = (t?: FixedEventTime) => {
    if (!t || t.kind === "none") return "仅凭条件";
    if (t.kind === "day") return `第 ${t.day} 天起`;
    if (t.kind === "date") return `${t.date} 起`;
    if (t.kind === "every") return `每 ${t.days} 天一次${t.start ? `（第 ${t.start} 天起）` : ""}`;
    if (t.kind === "weekly") return `每周${"一二三四五六日"[t.dow] ?? "一"}`;
    if (t.kind === "monthly") return `每月 ${t.d} 号`;
    return `每年 ${t.md}`;
  };
  const condText = (c: FixedCond): string => {
    const op = c.kind === "stat" || c.kind === "metric" || c.kind === "rel" ? cmpSym(c.op) : "";
    switch (c.kind) {
      case "stat": return `${STAT_LABELS[c.key as StatKey] ?? c.key} ${op} ${c.value}`;
      case "metric": return `${FIXED_METRICS.find((m) => m.key === c.key)?.label ?? c.key} ${op} ${c.value}`;
      case "rel": return `与${personName(c.key)}关系 ${op} ${c.value}`;
      case "location": return `位于 ${locName(c.key)}`;
      case "item": return `持有「${itemName(c.key)}」`;
      case "event": return `已触发「${events.find((e) => e.id === c.key)?.name || "（未选）"}」`;
      case "time": return `开局后 ${c.op === "lte" ? "≤" : "≥"} ${c.value} ${TIME_UNIT_LABEL[c.unit]}`;
      case "date": return `日期${c.op === "lte" ? "不晚于" : "不早于"} ${c.date || "（未填）"}`;
      case "flag": return `变量「${c.key || "未命名"}」${cmpSym(c.op)} ${c.value}`;
      case "clock": return `时段 ${c.from}~${c.to}`;
      case "quest": return `「${String(quests.find((q) => q.id === c.key)?.label ?? "").trim() || c.key || "未选"}」${QUEST_STATE_LABEL[c.state]}`;
      case "side": return `「${sides.find((q) => q.id === c.key)?.label || c.key || "未选"}」${SIDE_STATE_LABEL[c.state]}`;
      default: return condBrief(c, events);
    }
  };

  const effectText = (f: FixedEffect): string => {
    const d = "delta" in f ? `${f.delta > 0 ? "+" : ""}${f.delta}` : "";
    switch (f.kind) {
      case "stat": return `${STAT_LABELS[f.key as StatKey] ?? f.key} ${d}`;
      case "metric": return `${FIXED_METRICS.find((m) => m.key === f.key)?.label ?? f.key} ${d}`;
      case "rel": return `与${personName(f.key)}关系 ${d}`;
      case "addItem": return `获得「${itemName(f.key)}」`;
      case "removeItem": return `失去「${itemName(f.key)}」`;
      case "unlockLocation": return `解锁 ${locName(f.key)}`;
      case "flag": return `变量「${f.key || "未命名"}」${f.set ? `设为 ${f.delta}` : d}`;
      default: return effectBrief(f);
    }
  };
  const libName = (id: string) => lib.events.find((e) => e.id === id)?.name ?? events.find((e) => e.id === id)?.name ?? id;

  /* ——— 事件库：仅本作品 / 当前世界自带的事件；新建作品为空，不带娱乐圈 123 条预设 ——— */
  if (mode === "library") {
    const have = new Set(events.map((e) => e.id));
    const importList = (list: FixedEvent[]) => {
      // NPC 之间的事件导入后默认「随机触发」
      const npcIds = new Set(lib.groups.filter((g) => g.kind === "npc").flatMap((g) => (Array.isArray(g.events) ? g.events : []).map((e) => e.id)));
      const fresh = list.filter((e) => !have.has(e.id)).map((e) => ({ ...structuredClone(e), random: e.random ?? (npcIds.has(e.id) || undefined) }));
      if (fresh.length) save([...events, ...fresh]);
    };
    const missingAll = lib.events.filter((e) => !have.has(e.id)).length;
    const emptyLib = lib.groups.length === 0;
    return (
      <div className="space-y-3">
        <ModeSwitch mode={mode} setMode={setMode} hidePreview={modMode} />
        {!modMode && <ScopeBanner scope="save">导入的事件写入当前存档。事件库内容来自当前世界观模组。</ScopeBanner>}
        {emptyLib ? (
          <EmptyState>
            {modMode
              ? "事件库还是空的。回到「编辑」新建，或用「我的模板」套用。"
              : "当前世界观没有提供事件库。"}
          </EmptyState>
        ) : (
          <>
            <SearchBox value={q} onChange={setQ} placeholder="搜索事件名 / 提示词" />
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-paper-2/60 px-4 py-3">
              <p className="text-[12.5px] leading-relaxed text-ink-soft">
                共 <strong className="text-ink">{lib.events.length}</strong> 个事件，已加入 {lib.events.length - missingAll} 个。导入后可在「编辑」中逐条修改；人物链的后续节点默认「需激活」，由前一节点触发后解锁。
              </p>
              <button disabled={!missingAll} onClick={() => importList(lib.events)}
                className="shrink-0 rounded-full bg-gradient-to-r from-jade to-coral px-4 py-1.5 text-[12.5px] font-bold text-white shadow transition disabled:opacity-40">
                {missingAll ? `全部导入（${missingAll}）` : "已全部导入"}
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([{ id: "all", label: "全部" }, ...LIBRARY_KINDS] as { id: LibraryKind | "all"; label: string }[]).map((k) => {
                const n = (k.id === "all" ? lib.groups : lib.groups.filter((g) => g.kind === k.id)).reduce((t, g) => t + g.events.length, 0);
                if (k.id !== "all" && n === 0) return null;
                return (
                  <button key={k.id} onClick={() => setLibKind(k.id)}
                    className={`rounded-full px-3 py-1 text-[12px] font-bold transition ${libKind === k.id ? "bg-jade text-white shadow" : "bg-paper-2 text-ink-soft ring-1 ring-line hover:text-ink"}`}>
                    {k.label} <span className="opacity-70">{n}</span>
                  </button>
                );
              })}
            </div>
            {q && !lib.events.some((e) => matches(q, e.name, e.prompt)) && <EmptyState>没有匹配「{q}」的事件。</EmptyState>}
            {lib.groups.filter((g) => libKind === "all" || g.kind === libKind).map((g) => {
              if (q && !g.events.some((e) => matches(q, e.name, e.prompt))) return null;
              const left = g.events.filter((e) => !have.has(e.id)).length;
              return (
                <section key={g.id} className="overflow-hidden rounded-2xl border border-line bg-paper-2/40">
                  <header className="flex items-center gap-3 border-b border-line/70 px-4 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-bold text-ink">{g.title}</span>
                      <span className="block truncate text-[11px] text-ink-soft">{g.desc}</span>
                    </span>
                    {!modMode && game && (() => {
                      const ids = randomGroupIds(lib.groups, game.randomGroups);
                      const on = ids.includes(g.id);
                      return (
                        <button onClick={() => setRandomGroups(on ? ids.filter((x) => x !== g.id) : [...ids, g.id])} aria-pressed={on}
                          title={`无需导入：满足条件时每回合约 ${Math.round(RANDOM_CHANCE * 100)}% 概率随机上演一桩`}
                          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-bold transition ${on ? "border-coral bg-coral/10 text-coral" : "border-line text-ink-soft hover:border-coral/50"}`}>
                          <span className="inline-flex items-center gap-1"><IconDice size={12} /> 随机{on ? "开" : "关"}</span>
                        </button>
                      );
                    })()}
                    <button disabled={!left} onClick={() => importList(g.events)}
                      className="shrink-0 rounded-full border border-jade/40 px-3 py-1 text-[11.5px] font-bold text-jade transition hover:bg-jade/10 disabled:border-line disabled:text-ink-soft/60">
                      {left ? `导入本组（${left}）` : "已导入"}
                    </button>
                  </header>
                  <ul className="divide-y divide-line/60">
                    {g.events.filter((e) => matches(q, e.name, e.prompt)).map((e) => {
                      const added = have.has(e.id);
                      return (
                        <li key={e.id} className="px-4 py-2.5">
                         <div className="flex items-start gap-3">
                          <button onClick={() => setLibOpen(libOpen === e.id ? null : e.id)} aria-expanded={libOpen === e.id} className="min-w-0 flex-1 text-left">
                            <span className="flex items-center gap-2">
                              <span className="truncate text-[13px] font-semibold text-ink">{e.name}</span>
                              {e.locked && <span className="shrink-0 rounded bg-coral/12 px-1.5 py-px text-[10px] font-bold text-coral">需激活</span>}
                            </span>
                            <span className="mt-0.5 block text-[11px] text-ink-soft">
                              {g.kind === "npc" && <span className="mr-1 inline-flex items-center gap-0.5 font-bold text-coral"><IconDice size={12} /> 随机</span>}{timeText(e.time)}{(e.conds ?? []).map((c) => ` · ${condText(c)}`).join("")}
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-0.5 text-[10.5px] font-bold text-jade/80">{libOpen === e.id ? <>收起详情 <IconChevronUp size={10} /></> : <>查看详情 <IconChevronDown size={10} /></>}</span>
                          </button>
                          <button disabled={added} onClick={() => importList([e])}
                            className="shrink-0 rounded-full bg-paper px-3 py-1 text-[11.5px] font-bold text-jade ring-1 ring-line transition hover:ring-jade/50 disabled:text-ink-soft/60">
                            {added ? "已加入" : "＋ 加入"}
                          </button>
                         </div>
                          {libOpen === e.id && (
                            <div className="mt-2.5 space-y-2.5 rounded-xl border border-line/70 bg-paper/70 p-3 text-[12px]">
                              <div className="flex flex-wrap gap-1.5">
                                <span className="rounded bg-jade/12 px-1.5 py-px text-[10px] font-bold text-jade">{e.once ? "一次性" : "可重复"}</span>
                                <span className={`rounded px-1.5 py-px text-[10px] font-bold ${e.locked ? "bg-coral/12 text-coral" : "bg-ink-soft/10 text-ink-soft"}`}>{e.locked ? "需前置事件激活" : "开局即可触发"}</span>
                                <span className="rounded bg-ink-soft/10 px-1.5 py-px text-[10px] font-bold text-ink-soft">{timeText(e.time)}</span>
                              </div>
                              <DetailRow label="触发条件">{e.conds?.length ? e.conds.map(condText).join("　·　") : "无（同时满足以上时间即可）"}</DetailRow>
                              <DetailRow label="属性变化">{e.effects?.length ? e.effects.map(effectText).join("　·　") : "无"}</DetailRow>
                              {e.nextIds?.length ? <DetailRow label="后续事件">{e.nextIds.map(libName).join("、")}</DetailRow> : null}
                              <DetailRow label="事件提示词"><span className="whitespace-pre-line leading-relaxed text-ink">{e.prompt}</span></DetailRow>
                            </div>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </>
        )}
      </div>
    );
  }

  /* ——— 预览模式：只呈现玩家已实际触发的事件（未触发者完全隐藏） ——— */
  if (mode === "preview") {
    const seen = events.filter((e) => fired.has(e.id));
    return (
      <div className="space-y-3">
        <ModeSwitch mode={mode} setMode={setMode} hidePreview={modMode} />
        <p className="wg-field-help text-[12.5px] leading-relaxed text-ink-soft">
          玩家视角：只显示已触发过的固定事件；未触发的对玩家和 AI 都不可见。
        </p>
        {seen.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-paper-2/50 px-4 py-8 text-center text-[13px] text-ink-soft">
            玩家目前还没有触发任何固定事件。游戏照常自由进行。
          </div>
        ) : (
          <div className="space-y-2">
            {seen.map((e) => (
              <div key={e.id} className="rounded-2xl border border-line bg-paper-2/60 px-4 py-3">
                <p className="text-[14px] font-bold text-ink">{e.name || "（未命名事件）"}</p>
                <p className="mt-1 line-clamp-2 text-[12px] text-ink-soft">{e.prompt}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  /* ——— 编辑模式 ——— */
  return (
    <div className="space-y-3">
      {confirmEl}
      <div className="flex flex-wrap items-center gap-2">
        <ModeSwitch mode={mode} setMode={setMode} hidePreview={modMode} />
        <AiEventWriter
          existing={events}
          world={worldContext}
          onApply={(list) => { save(list); setOpenId(list[0]?.id ?? null); }}
        />
      </div>
      {!modMode && <ScopeBanner scope="save">固定事件只作用于当前存档，修改即时保存。模组预设剧本只在新开局时写入。</ScopeBanner>}

      {tpls.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-paper-2/40 px-3 py-2">
          <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-ink-soft">我的模板</span>
          {tpls.map((t) => (
            <span key={t.id} className="inline-flex items-center overflow-hidden rounded-full border border-line bg-paper text-[12px]">
              <button onClick={() => addFromTpl(t)} className="px-2.5 py-1 font-semibold text-jade hover:bg-jade/10" title="用这个模板新建事件">＋ {t.name}</button>
              <button type="button" onClick={() => setTpls(removeTemplate(t.id))} className="border-l border-line px-1.5 py-1 text-ink-soft hover:text-danger" aria-label={`删除模板 ${t.name}`}>×</button>
            </span>
          ))}
        </div>
      )}
      {toast && <p role="status" className="rounded-xl bg-jade/10 px-3 py-2 text-[12.5px] font-semibold text-jade">{toast}</p>}

      {events.length === 0 && (
        <div className="wg-story-empty flex flex-col items-center gap-2.5 rounded-xl px-3 py-4 text-center">
          <p className="text-[12px] text-ink-soft">还没有固定事件</p>
          <button type="button" onClick={add} className="rounded-full border border-line bg-paper px-3.5 py-1.5 text-[12px] font-semibold text-ink transition hover:border-jade hover:text-jade">
            ＋ 新增固定事件
          </button>
        </div>
      )}

      {evIssues.length > 0 && <AuditBar issues={evIssues} onJump={(at) => { setQ(""); setOpenId(at.slice(6)); }} />}
      {events.length > 4 && <SearchBox value={q} onChange={setQ} placeholder="搜索事件名 / 提示词" count={events.filter((e) => matches(q, e.name, e.prompt)).length} />}
      {q && events.length > 0 && !events.some((e) => matches(q, e.name, e.prompt)) && <EmptyState>没有匹配「{q}」的事件。</EmptyState>}

      <div className="space-y-2">
        {events.map((e) => {
          if (!matches(q, e.name, e.prompt)) return null;
          const open = openId === e.id;
          return (
            <div key={e.id} id={auditDomId(`event:${e.id}`)} className="scroll-mt-3 overflow-hidden rounded-lg border border-line bg-paper-2/60">
              <button onClick={() => setOpenId(open ? null : e.id)} className="flex w-full items-center gap-2 px-2.5 py-2 text-left">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-[13px] font-bold text-ink">{e.name || "（未命名事件）"}</span>
                    <AuditBadge issues={issuesAt(audit, `event:${e.id}`)} />
                    {e.once && <span className="shrink-0 rounded bg-jade/12 px-1.5 py-px text-[10px] font-bold text-jade">一次性</span>}
                    {e.openingPrompt && <span className="shrink-0 rounded bg-coral/12 px-1.5 py-px text-[10px] font-bold text-coral">开局提示词</span>}
                    {e.locked && <span className="shrink-0 rounded bg-coral/12 px-1.5 py-px text-[10px] font-bold text-coral">需激活</span>}
                    {fired.has(e.id) && <span className="shrink-0 rounded bg-gold/15 px-1.5 py-px text-[10px] font-bold text-gold">已触发</span>}
                    {(game?.sim.eventsActive ?? []).includes(e.id) && <span className="shrink-0 rounded bg-coral/15 px-1.5 py-px text-[10px] font-bold text-coral">进行中</span>}
                  </span>
                  <span className="mt-0.5 block truncate text-[11px] text-ink-soft">
                    {usesRandomEventPool(e) && <span className="mr-1 inline-flex items-center gap-0.5 font-bold text-coral"><IconDice size={12} /> 随机</span>}
                    {e.trigger && e.trigger.kind !== "auto" && <span className="mr-1 font-bold text-jade">{TRIGGER_LABEL[e.trigger.kind]} ·</span>}
                    {String(e.chain ?? "").trim() && <span className="mr-1 font-bold text-gold">链「{String(e.chain ?? "").trim()}」·</span>}
                    {e.keywords?.length ? <span className="mr-1 font-bold text-jade">关键词：{e.keywords.slice(0, 3).join("、")}{e.keywords.length > 3 ? "…" : ""} ·</span> : null}{timeText(e.time)}
                    {(e.conds?.length ?? 0) > 0 ? ` · ${e.conds!.length} 项条件` : " · 无条件"}
                  </span>
                </span>
                <span className="inline-flex shrink-0 items-center gap-0.5 text-[12px] text-ink-soft">{open ? <>收起 <IconChevronUp size={12} /></> : <>展开 <IconChevronDown size={12} /></>}</span>
              </button>

              {open && (
                /* 功能注释：展开编辑区收紧行距与说明，避免一条事件占半屏 */
                <div className="space-y-1.5 border-t border-line px-2.5 py-1.5">
                  <AuditList issues={issuesAt(audit, `event:${e.id}`)} />
                  {/* 名称 */}
                  <Field label="事件名称">
                    <input value={String(e.name ?? "")} onChange={(ev) => patch(e.id, { name: ev.target.value })}
                      placeholder="如：第一次试镜" className={`w-full rounded-lg border bg-paper-2 px-2 py-1 text-[12.5px] text-ink ${String(e.name ?? "").trim() ? "border-line" : "border-danger"}`} />
                    {!String(e.name ?? "").trim() && <p className="mt-0.5 text-[10.5px] text-danger">必填</p>}
                  </Field>

                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    <Field label="触发方式">
                      <TriggerEditor ev={e} events={events} onChange={(trigger) => patch(e.id, { trigger })} />
                    </Field>
                    <Field label="剧情 BGM">
                      <AudioPicker value={e.bgm} kind="bgm" empty="（不切换，沿用当前）" className={selCls} onChange={(bgm) => patch(e.id, { bgm })} />
                    </Field>
                  </div>

                  {/* 触发时间 */}
                  <Field label="触发时间">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <select className={selCls} value={e.time?.kind ?? "none"}
                        onChange={(ev) => {
                          const k = ev.target.value as FixedEventTime["kind"];
                          const time: FixedEventTime = k === "day" ? { kind: "day", day: 1 } : k === "date" ? { kind: "date", date: "" }
                            : k === "every" ? { kind: "every", days: 7 } : k === "weekly" ? { kind: "weekly", dow: 5 } : k === "monthly" ? { kind: "monthly", d: 1 } : k === "yearly" ? { kind: "yearly", md: "01.01" } : { kind: "none" };
                          // 周期事件天然可重复：切到周期触发时自动取消「只触发一次」
                          patch(e.id, PERIODIC_TIME.has(k) ? { time, once: false } : { time });
                        }}>
                        <option value="none">不设时间 · 仅凭条件</option>
                        <option value="day">开始后第几天</option>
                        <option value="date">固定游戏日期</option>
                        <optgroup label="周期触发（可重复）">
                          <option value="every">每隔 N 天</option>
                          <option value="weekly">每周固定一天</option>
                          <option value="monthly">每月固定一天</option>
                          <option value="yearly">每年固定日期</option>
                        </optgroup>
                      </select>
                      {e.time?.kind === "every" && (() => { const t = e.time; return (
                        <span className="flex flex-wrap items-center gap-1 text-[12px] text-ink-soft">每隔
                          <input type="number" min={1} className={numCls} value={t.days} onChange={(ev) => patch(e.id, { time: { ...t, days: Math.max(1, Number(ev.target.value) || 1) } })} />天一次，从第
                          <input type="number" min={0} className={numCls} value={t.start ?? 0} onChange={(ev) => patch(e.id, { time: { ...t, start: Math.max(0, Number(ev.target.value) || 0) || undefined } })} />天起
                        </span>
                      ); })()}
                      {e.time?.kind === "weekly" && (() => { const t = e.time; return (
                        <select className={selCls} value={t.dow} onChange={(ev) => patch(e.id, { time: { kind: "weekly", dow: Number(ev.target.value) } })} aria-label="每周几">
                          {"一二三四五六日".split("").map((d, i) => <option key={i} value={i}>每周{d}</option>)}
                        </select>
                      ); })()}
                      {e.time?.kind === "monthly" && (() => { const t = e.time; return (
                        <span className="flex items-center gap-1 text-[12px] text-ink-soft">每月
                          <input type="number" min={1} max={31} className={numCls} value={t.d} onChange={(ev) => patch(e.id, { time: { kind: "monthly", d: Math.min(31, Math.max(1, Number(ev.target.value) || 1)) } })} />号
                        </span>
                      ); })()}
                      {e.time?.kind === "yearly" && (() => { const t = e.time; return (<>
                        <input className={selCls + " w-24"} placeholder="12.25" value={t.md ?? ""} onChange={(ev) => patch(e.id, { time: { kind: "yearly", md: ev.target.value } })} aria-label="每年几月几日" />
                        {(() => { const m = /^(\d{1,2})[-./](\d{1,2})$/.exec((t.md ?? "").trim()); return !m || +m[1] < 1 || +m[1] > 12 || +m[2] < 1 || +m[2] > 31; })() && <span className="text-[10.5px] text-danger">格式 月.日</span>}
                      </>); })()}
                      {e.time?.kind === "day" && (
                        <span className="flex items-center gap-1 text-[12px] text-ink-soft">第
                          <input type="number" className={numCls} value={e.time.day}
                            onChange={(ev) => patch(e.id, { time: { kind: "day", day: Math.max(0, Number(ev.target.value) || 0) } })} />天起
                        </span>
                      )}
                      {e.time?.kind === "date" && (
                        <input className={selCls + " w-32"} placeholder="2005.03.15" value={e.time.date}
                          onChange={(ev) => patch(e.id, { time: { kind: "date", date: ev.target.value } })} />
                      )}
                      {e.time?.kind === "date" && !/^\d{4}[-./]\d{2}[-./]\d{2}$/.test(e.time.date) && <span className="text-[10.5px] text-danger">格式 2005.03.15</span>}
                    </div>
                  </Field>

                  {/* 属性条件 */}
                  <Field label="属性条件">
                    <div className="space-y-1">
                      {(e.conds ?? []).map((c, i) => (
                        <CondRow key={i} c={c} events={events} selfId={e.id} quests={quests} sides={sides}
                          onChange={(nc) => patch(e.id, { conds: (e.conds ?? []).map((x, j) => (j === i ? nc : x)) })}
                          onDelete={() => patch(e.id, { conds: (e.conds ?? []).filter((_, j) => j !== i) })} />
                      ))}
                      <select className={selCls} value=""
                        onChange={(ev) => { const k = ev.target.value as FixedCond["kind"]; if (k) patch(e.id, { conds: [...(e.conds ?? []), draftDefaults.cond(k)] }); }}>
                        <option value="">＋ 添加条件…</option>
                        <option value="stat">主角属性</option>
                        <option value="metric">名气/口碑/压力等</option>
                        <option value="rel">与 NPC 的关系</option>
                        <option value="location">当前地点</option>
                        <option value="item">持有物品</option>
                        <option value="event">已触发事件</option>
                        <option value="flag">规则变量（含事件链状态）</option>
                        <option value="quest">主线节点</option>
                        <option value="side">支线进度</option>
                      </select>
                      <CondLogic x={e} events={events} selfId={e.id} quests={quests} sides={sides} onChange={(p) => patch(e.id, p)} />
                    </div>
                  </Field>

                  {/* 事件提示词 */}
                  <Field label="事件提示词">
                    <textarea value={String(e.prompt ?? "")} onChange={(ev) => patch(e.id, { prompt: ev.target.value })} rows={2}
                      placeholder="这一幕的情境与要发生的事（AI 只演绎，不决定是否触发）"
                      className={`w-full resize-y rounded-lg border bg-paper-2 px-2 py-1 text-[12.5px] leading-snug text-ink ${String(e.prompt ?? "").trim() ? "border-line" : "border-danger"}`} />
                    {!String(e.prompt ?? "").trim() && <p className="mt-0.5 text-[10.5px] text-danger">必填</p>}
                  </Field>

                  {/* 触发后果 */}
                  <Field label="触发后的属性变化">
                    <div className="space-y-1">
                      {(e.effects ?? []).map((ef, i) => (
                        <EffectRow key={i} ef={ef}
                          onChange={(ne) => patch(e.id, { effects: (e.effects ?? []).map((x, j) => (j === i ? ne : x)) })}
                          onDelete={() => patch(e.id, { effects: (e.effects ?? []).filter((_, j) => j !== i) })} />
                      ))}
                      <select className={selCls} value=""
                        onChange={(ev) => { const k = ev.target.value as FixedEffect["kind"]; if (k) patch(e.id, { effects: [...(e.effects ?? []), draftDefaults.effect(k)] }); }}>
                        <option value="">＋ 添加后果…</option>
                        <option value="stat">增减主角属性</option>
                        <option value="metric">增减名气/口碑/压力等</option>
                        <option value="rel">增减 NPC 关系</option>
                        <option value="addItem">获得物品</option>
                        <option value="removeItem">移除物品</option>
                        <option value="unlockLocation">解锁地点</option>
                      </select>
                    </div>
                  </Field>

                  {/* 开关 */}
                  <div className="flex flex-wrap gap-x-3 gap-y-1">
                    {/* 功能注释：勾选后开局用本条 prompt 参与第一场剧情；未勾选不在开局自动播放 */}
                    <Toggle
                      checked={!!e.openingPrompt}
                      label="开局提示词（进游戏时与开局地点一起生成第一场）"
                      onChange={(v) => patch(e.id, { openingPrompt: v || undefined })}
                    />
                    <Toggle checked={!!e.once} label="只触发一次" onChange={(v) => patch(e.id, { once: v })} />
                    <Toggle checked={!!e.locked} label="需前置激活" onChange={(v) => patch(e.id, { locked: v })} />
                    <Toggle checked={!!e.inline} label="插入对话流" onChange={(v) => patch(e.id, { inline: v || undefined })} />
                    {(!e.trigger || e.trigger.kind === "auto") && !e.keywords?.some((k) => k.trim()) && (
                      <Toggle checked={usesRandomEventPool(e)} label={`随机池约 ${Math.round(RANDOM_CHANCE * 100)}%`} onChange={(v) => patch(e.id, { random: v })} />
                    )}
                    {!e.once && (
                      <label className="flex items-center gap-1 text-[11.5px] text-ink">
                        冷却
                        <input type="number" min={0} className="w-14 rounded-lg border border-line bg-paper-2 px-1.5 py-0.5 text-[11.5px]" value={e.cooldown ?? ""} placeholder="0"
                          onChange={(ev) => { const n = Math.max(0, Math.round(Number(ev.target.value)) || 0); patch(e.id, { cooldown: n || undefined }); }} />
                        天
                      </label>
                    )}
                  </div>

                  <div className="flex items-center justify-between border-t border-line pt-1.5">
                    <span className="flex gap-1">
                      <button onClick={() => move(e.id, -1)} disabled={events[0]?.id === e.id} className="rounded-lg border border-line px-2 py-1 text-[11.5px] text-ink disabled:opacity-30" aria-label="上移">↑</button>
                      <button onClick={() => move(e.id, 1)} disabled={events[events.length - 1]?.id === e.id} className="rounded-lg border border-line px-2 py-1 text-[11.5px] text-ink disabled:opacity-30" aria-label="下移">↓</button>
                    </span>
                    <span className="flex flex-wrap justify-end gap-1">
                    <button onClick={() => { setTpls(saveTemplate(e)); flash(`已存为模板「${e.name || "未命名事件"}」`); }} className="rounded-lg border border-line px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade">存为模板</button>
                    {!modMode && <button onClick={() => toWorldBook(e)} disabled={!String(e.prompt ?? "").trim()} className="rounded-lg border border-line px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40">写入世界书</button>}
                    <button onClick={() => remove(e.id)} className="rounded-lg border border-danger/50 px-2.5 py-1 text-[11.5px] font-bold text-danger transition hover:bg-danger/10">
                      删除
                    </button>
                    </span>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {events.length > 0 && (
        <button type="button" onClick={add} className="w-full rounded-xl border border-dashed border-line py-2.5 text-[12.5px] font-semibold text-ink-soft transition hover:border-jade hover:text-jade">
          ＋ 新增固定事件
        </button>
      )}
    </div>
  );
}

type Mode = "edit" | "library" | "preview";
const MODE_LABEL: Record<Mode, string> = { edit: "编辑", library: "事件库", preview: "预览" };
function ModeSwitch({ mode, setMode, hidePreview }: { mode: Mode; setMode: (m: Mode) => void; hidePreview?: boolean }) {
  const modes = (hidePreview ? (["edit", "library"] as const) : (["edit", "library", "preview"] as const));
  return (
    <div className="inline-flex rounded-full border border-line bg-paper-2/60 p-0.5 text-[12px] font-bold">
      {modes.map((m) => (
        <button key={m} type="button" onClick={() => setMode(m)}
          className={`rounded-full px-3.5 py-1.5 transition ${mode === m ? "bg-jade text-white shadow-sm" : "text-ink-soft hover:text-ink"}`}>
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

function DetailRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">{label}</p>
      <div className="text-ink">{children}</div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-0.5 text-[10.5px] font-semibold text-ink-soft">{label}</p>
      {children}
    </div>
  );
}

function Toggle({ checked, label, onChange }: { checked: boolean; label: string; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-[11.5px] font-medium text-ink">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 accent-[var(--jade)]" />
      {label}
    </label>
  );
}

/* srcs / people：调用方（如结局编辑器）传入「正在编辑的作品」的数值来源与人物；不传则用当前世界 */
/* sides：剧情线编辑器传入「正在编辑的作品」的支线；不传则用当前世界 */
function ConditionNumber({ value, min, max, step, onChange }: { value: number; min?: number; max?: number; step?: number; onChange: (value: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input type="number" aria-label="条件数值" className={numCls} min={min} max={max} step={step}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const number = e.target.valueAsNumber;
        if (Number.isFinite(number)) onChange(Math.max(min ?? -Infinity, Math.min(max ?? Infinity, number)));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

/** 功能注释：剧情线精简态先藏起来的进阶条件；已选中的仍显示，避免旧稿打不开 */
const PLOT_ADVANCED_KINDS = new Set<string>(["group", "flagSet", "relSet", "memory", "clock", "modVar", "modCfg", "modCond"]);

export function CondRow({ c, events, selfId, onChange, onDelete, srcs, people, quests, sides, simple }: {
  c: FixedCond; events: FixedEvent[]; selfId: string; onChange: (c: FixedCond) => void; onDelete: () => void;
  srcs?: ValueSrc[]; people?: { id: string; name: string }[]; quests?: QuestOpt[]; sides?: QuestOpt[];
  /** 功能注释：主线/支线用精简下拉，默认只留常用条件；点「更多条件」再展开 */
  simple?: boolean;
}) {
  // 功能注释：模组编辑器内（有 DraftRefs）下拉只读当前表单；游玩态才读当前生效世界
  const draftRefs = useDraftRefs();
  const qOpts = quests ?? (draftRefs ? [] : questOpts());
  const sOpts = sides ?? (draftRefs ? [] : sideOpts());
  if (!srcs && draftRefs?.srcs) srcs = draftRefs.srcs;
  const roomOpts = draftRefs ? draftRefs.rooms : LOCATIONS.map((l) => ({ id: l.id, name: l.name }));
  const itemOpts = draftRefs ? draftRefs.items : ALL_ITEMS.map((i) => ({ id: i.id, name: i.name }));
  const factionOpts = draftRefs ? (draftRefs.factions ?? []) : liveFactions().map((f) => ({ id: f.id, name: f.name }));
  // 功能注释：声望条件 / 效果属于「阵营声望」玩法；编辑器草稿看本作品是否添加，游玩态看当前世界
  const repOn = draftRefs ? !!draftRefs.factionRep : feature("factionRep");
  const attrOpts = attrOptsOf(srcs);
  const attrDefs = draftRefs ? draftRefs.attrs : undefined;
  const peopleOpts = (people ?? draftRefs?.people ?? PEOPLE).map((p) => ({ v: p.id, l: p.name }));
  const ck = "key" in c ? c.key : "";
  const keyOpts = (opts: { v: string; l: string }[]) => (
    <>
      {!opts.some((o) => o.v === ck) && <option value={ck}>{ck ? `已失效：${ck}` : "（请选择）"}</option>}
      {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </>
  );
  const numeric = c.kind === "stat" || c.kind === "metric" || c.kind === "rel";
  // 功能注释：下拉只露出「当前作品真正能配」的条件；功能扩展 MOD / 空物品 / 空势力不硬塞不可用项
  const hasPeople = peopleOpts.length > 0;
  const hasRooms = roomOpts.length > 0;
  const hasItems = itemOpts.length > 0;
  const hasFactions = factionOpts.length > 0;
  const showModVar = hasExtList("vars") || c.kind === "modVar";
  const showModCfg = hasExtList("config") || c.kind === "modCfg";
  const showModCond = hasExtList("conds") || c.kind === "modCond";
  const modBroken = (c.kind === "modVar" && !hasExtList("vars"))
    || (c.kind === "modCfg" && !hasExtList("config"))
    || (c.kind === "modCond" && !hasExtList("conds"));
  const kindKey = c.kind === "metric" ? "stat" : c.kind;
  const [moreKinds, setMoreKinds] = useState(() => !simple || PLOT_ADVANCED_KINDS.has(kindKey));
  const showAdvanced = !simple || moreKinds || PLOT_ADVANCED_KINDS.has(kindKey);
  const delBtn = "shrink-0 self-center rounded-lg border border-danger/30 bg-danger/5 px-2.5 py-1 text-[12px] font-semibold text-danger transition hover:bg-danger/10";
  // 功能注释：属性/数值条件单行排；括号组与多人好感仍允许换行
  const fieldsWrap = c.kind === "group" || c.kind === "relSet";
  return (
    <div className="fixed-cond-row flex items-start gap-1.5 rounded-lg bg-paper/50 px-1.5 py-1">
      <div className={`flex min-w-0 flex-1 items-center gap-1 ${fieldsWrap ? "flex-wrap" : "flex-nowrap overflow-x-auto"}`}>
      <select className={`${selCls} shrink-0`} value={kindKey} onChange={(e) => {
        const k = e.target.value as FixedCond["kind"];
        const first = attrOpts[0];
        onChange(k === "stat" ? { kind: first?.kind ?? "stat", key: first?.key ?? "", op: "gte", value: 1 } as FixedCond : defaultCond(e.target.value as FixedCond["kind"], draftRefs));
      }}>
        <optgroup label="常用">
          <option value="stat">属性</option>
          <option value="event">已触发事件</option>
          <option value="time">已过时间</option>
          <option value="date">游戏日期</option>
          <option value="flag">规则变量</option>
          {showAdvanced && <option value="memory">记忆标记</option>}
          {showAdvanced && <option value="flagSet">标记是否存在</option>}
          {showAdvanced && <option value="group">（ ）括号子组</option>}
        </optgroup>
        <optgroup label="人物 · 地点 · 物品">
          {(hasPeople || c.kind === "rel") && <option value="rel">NPC 关系</option>}
          {showAdvanced && (hasPeople || c.kind === "relSet") && <option value="relSet">多人好感</option>}
          {(hasRooms || c.kind === "location") && <option value="location">当前地点</option>}
          {(hasRooms || c.kind === "visited") && <option value="visited">去过的地点</option>}
          {(hasItems || c.kind === "item") && <option value="item">持有物品</option>}
          {showAdvanced && <option value="clock">当日时段</option>}
        </optgroup>
        <optgroup label="剧情进度">
          <option value="quest">主线进度</option>
          <option value="side">支线进度</option>
        </optgroup>
        {(repOn || hasFactions || c.kind === "faction" || c.kind === "npcFaction" || c.kind === "factionTerritory") && (
          <optgroup label="势力">
            {repOn && <option value="faction">阵营声望</option>}
            {(hasFactions || c.kind === "npcFaction") && <option value="npcFaction">人物所属势力</option>}
            {(hasFactions || c.kind === "factionTerritory") && <option value="factionTerritory">当前地点属于势力范围</option>}
          </optgroup>
        )}
        {showAdvanced && (showModVar || showModCfg || showModCond) && (
          <optgroup label="功能扩展 MOD（需先导入扩展包）">
            {showModVar && <option value="modVar">扩展 · 私有变量</option>}
            {showModCfg && <option value="modCfg">扩展 · 配置分支</option>}
            {showModCond && <option value="modCond">扩展 · 条件算子</option>}
          </optgroup>
        )}
      </select>
      {simple && !showAdvanced && (
        <button type="button" className="shrink-0 rounded-full px-1.5 py-0.5 text-[11px] font-semibold text-ink-soft hover:bg-ink/[0.05] hover:text-jade" onClick={() => setMoreKinds(true)}>
          更多条件…
        </button>
      )}
      {modBroken && (
        <button
          type="button"
          className="rounded-full border border-jade/40 bg-jade/10 px-2 py-0.5 text-[11px] font-semibold text-jade hover:bg-jade/15"
          onClick={() => onChange(defaultCond("event", draftRefs))}
          title="改成「已触发事件」"
        >
          改用常用条件
        </button>
      )}
      {(c.kind === "modVar" || c.kind === "modCfg") && (
        <>
          <ModRefPicker mod={c.mod} value={c.key} list={c.kind === "modVar" ? "vars" : "config"} onChange={(mod, key) => onChange({ ...c, mod, key })} />
          <span className="inline-flex shrink-0 items-center gap-1">
            <select className={`${selCls} !max-w-none w-auto shrink-0`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as CmpOp })}>
              {CMP_OPS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
            <ConditionNumber value={c.value} onChange={(value) => onChange({ ...c, value })} />
          </span>
        </>
      )}
      {c.kind === "modCond" && <ModRefPicker mod={c.mod} value={c.id} list="conds" onChange={(mod, id) => onChange({ ...c, mod, id })} />}

      {c.kind === "flagSet" && (
        <>
          <input className={`${numCls} !w-28`} placeholder="标记名" value={c.key} maxLength={24} onChange={(e) => onChange({ ...c, key: e.target.value.trim() })} />
          <select className={selCls} value={c.exists === false ? "no" : "yes"} onChange={(e) => onChange({ ...c, exists: e.target.value === "yes" })}>
            <option value="yes">存在</option>
            <option value="no">不存在</option>
          </select>
        </>
      )}
      {c.kind === "group" && (
        <div className="w-full space-y-1.5 border-l-2 border-jade/40 pl-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button type="button" aria-pressed={!!c.not} onClick={() => onChange({ ...c, not: !c.not || undefined })}
              className={`rounded-full border px-2 py-0.5 text-[11.5px] font-bold transition ${c.not ? "border-transparent bg-coral text-white" : "border-line bg-paper-2 text-ink-soft"}`}>非</button>
            <select className={selCls} value={c.match} onChange={(e) => onChange({ ...c, match: e.target.value as "all" | "any" })}>
              <option value="all">以下全部满足（且）</option>
              <option value="any">以下任一满足（或）</option>
            </select>
            <button type="button" onClick={() => onChange({ ...c, conds: [...(c.conds ?? []), defaultCond("flag", draftRefs)] })} className="rounded-lg border border-line px-2 py-1 text-[12px] text-ink-soft hover:text-ink">+ 条件</button>
            <button type="button" onClick={() => onChange({ ...c, conds: [...(c.conds ?? []), defaultCond("group", draftRefs)] })} className="rounded-lg border border-line px-2 py-1 text-[12px] text-ink-soft hover:text-ink">+ 子组</button>
            {/* 功能注释：子组占满一行，删除钮放进组头，避免被挤到组底看不见 */}
            <button type="button" onClick={onDelete} className={delBtn} aria-label="删除条件">删除</button>
          </div>
          {/* 功能注释：脏稿/AI 条件组常缺 conds；兜底空数组，避免④剧情展开条件行时 .length 崩页 */}
          {!(c.conds ?? []).length && (
            <p className="text-[11.5px] text-ink-soft">
              空组无意义，点右侧删除，或
              <button type="button" className="ml-1 font-semibold text-jade hover:underline" onClick={() => onChange({ ...c, conds: [defaultCond("flag", draftRefs)] })}>+ 条件</button>
            </p>
          )}
          {(c.conds ?? []).map((x, i) => (
            <CondRow key={i} c={x} events={events} selfId={selfId} srcs={srcs} people={people} quests={quests} sides={sides} simple={simple}
              onChange={(nx) => onChange({ ...c, conds: (c.conds ?? []).map((y, j) => (j === i ? nx : y)) })}
              onDelete={() => onChange({ ...c, conds: (c.conds ?? []).filter((_, j) => j !== i) })} />
          ))}
        </div>
      )}
      {(c.kind === "stat" || c.kind === "metric") && (
        <AttrPicker kind={c.kind} attrKey={c.key} opts={attrOpts} attrs={attrDefs} onPick={(kind, key) => onChange({ ...c, kind, key })} />
      )}
      {c.kind === "rel" && (
        <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
          {keyOpts(peopleOpts)}
        </select>
      )}
      {c.kind === "location" && (
        <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
          {keyOpts(roomOpts.map((l) => ({ v: l.id, l: l.name })))}
        </select>
      )}
      {c.kind === "item" && (
        <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
          {keyOpts(itemOpts.map((it) => ({ v: it.id, l: it.name })))}
        </select>
      )}
      {c.kind === "event" && (
        <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
          <option value="">（选择事件）</option>
          {events.filter((o) => o.id !== selfId).map((o) => <option key={o.id} value={o.id}>{o.name || "（未命名）"}</option>)}
        </select>
      )}

      {c.kind === "time" && (
        <>
          <span className="text-[12px] text-ink-soft">开局后</span>
          <select className={selCls} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as "gte" | "lte" })}>
            <option value="gte">满</option>
            <option value="lte">不超过</option>
          </select>
          <ConditionNumber min={0} step={0.5} value={c.value} onChange={(value) => onChange({ ...c, value })} />
          <select className={selCls} value={c.unit} onChange={(e) => onChange({ ...c, unit: e.target.value as typeof c.unit })}>
            {(["day", "week", "month", "year"] as const).map((u) => <option key={u} value={u}>{TIME_UNIT_LABEL[u]}</option>)}
          </select>
        </>
      )}
      {c.kind === "date" && (
        <>
          <select className={selCls} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as "gte" | "lte" })}>
            <option value="gte">不早于</option>
            <option value="lte">不晚于</option>
          </select>
          <input className={`${numCls} !w-28`} placeholder="2006.09.01" value={c.date} maxLength={10} onChange={(e) => onChange({ ...c, date: e.target.value.trim() })} />
          {c.date && !/^\d{4}\.\d{2}\.\d{2}$/.test(c.date) && <span className="text-[11px] text-danger">格式 YYYY.MM.DD</span>}
        </>
      )}

      {c.kind === "quest" && (
        <>
          <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
            {!qOpts.some((q) => q.id === c.key) && <option value={c.key}>{c.key ? `已失效：${c.key}` : "（请先在「剧情线 · 主线」添加）"}</option>}
            {qOpts.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
          </select>
          <select className={selCls} value={c.state} onChange={(e) => onChange({ ...c, state: e.target.value as QuestState })}>
            {(Object.keys(QUEST_STATE_LABEL) as QuestState[]).map((k) => <option key={k} value={k}>{QUEST_STATE_LABEL[k]}</option>)}
          </select>
        </>
      )}
      {c.kind === "side" && (
        <>
          <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
            {!sOpts.some((q) => q.id === c.key) && <option value={c.key}>{c.key ? `已失效：${c.key}` : "（请先在「剧情线 · 支线」添加）"}</option>}
            {sOpts.map((q) => <option key={q.id} value={q.id}>{q.label}</option>)}
          </select>
          <select className={selCls} value={c.state} onChange={(e) => onChange({ ...c, state: e.target.value as SideState })}>
            {(Object.keys(SIDE_STATE_LABEL) as SideState[]).map((k) => <option key={k} value={k}>{SIDE_STATE_LABEL[k]}</option>)}
          </select>
        </>
      )}
      {c.kind === "clock" && (
        <>
          <input type="time" className={`${numCls} !w-24`} value={c.from} onChange={(e) => onChange({ ...c, from: e.target.value })} aria-label="开始" />
          <span className="text-[12px] text-ink-soft">至</span>
          <input type="time" className={`${numCls} !w-24`} value={c.to} onChange={(e) => onChange({ ...c, to: e.target.value })} aria-label="结束" />
          <span className="text-[11px] text-ink-soft">可跨午夜</span>
        </>
      )}
      {c.kind === "faction" && (
        <>
          <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
            {keyOpts(factionOpts.map((f) => ({ v: f.id, l: f.name || "（未命名阵营）" })))}
          </select>
          <span className="inline-flex shrink-0 items-center gap-1">
            <select className={`${selCls} !max-w-none w-auto shrink-0`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as CmpOp })}>
              {CMP_OPS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
            <ConditionNumber min={-100} max={100} value={c.value} onChange={(value) => onChange({ ...c, value })} />
          </span>
        </>
      )}
      {c.kind === "npcFaction" && (
        <>
          <select className={selCls} value={c.npc ?? ""} onChange={(e) => onChange({ ...c, npc: e.target.value || undefined })} aria-label="人物">
            <option value="">当前地点有人</option>
            {peopleOpts.map((p) => <option key={p.v} value={p.v}>{p.l}</option>)}
          </select>
          <span className="text-[12px] text-ink-soft">属于</span>
          <select className={selCls} value={c.faction} onChange={(e) => onChange({ ...c, faction: e.target.value })} aria-label="势力">
            {keyOpts(factionOpts.map((f) => ({ v: f.id, l: f.name || "（未命名势力）" })))}
          </select>
          {!factionOpts.length && <span className="text-[11px] text-ink-soft">先在「① 基础 → 势力」里建势力</span>}
        </>
      )}
      {c.kind === "factionTerritory" && (
        <>
          <span className="text-[12px] text-ink-soft">当前地点属于</span>
          <select className={selCls} value={c.faction} onChange={(e) => onChange({ ...c, faction: e.target.value })} aria-label="势力">
            {keyOpts(factionOpts.map((f) => ({ v: f.id, l: f.name || "（未命名势力）" })))}
          </select>
          <span className="text-[12px] text-ink-soft">的势力范围</span>
          {!factionOpts.length && <span className="w-full text-[11px] text-ink-soft">先在「① 基础 → 势力」里建势力并勾选地点</span>}
        </>
      )}
      {c.kind === "visited" && (
        <select className={selCls} value={c.key} onChange={(e) => onChange({ ...c, key: e.target.value })}>
          {keyOpts(roomOpts.map((l) => ({ v: l.id, l: l.name })))}
        </select>
      )}
      {c.kind === "memory" && (
        <input className={`${numCls} !w-36`} placeholder="标记名，如 救过流浪猫" value={c.key} maxLength={24} onChange={(e) => onChange({ ...c, key: e.target.value.trim() })} />
      )}
      {c.kind === "relSet" && (
        <>
          <span className="flex flex-wrap gap-1">
            {peopleOpts.map((p) => { const on = c.keys.includes(p.v); return (
              <button key={p.v} type="button" aria-pressed={on} onClick={() => onChange({ ...c, keys: on ? c.keys.filter((k) => k !== p.v) : [...c.keys, p.v] })}
                className={`rounded-full border px-2 py-0.5 text-[11.5px] transition ${on ? "border-transparent bg-jade text-white" : "border-line bg-paper-2 text-ink-soft"}`}>{p.l}</button>
            ); })}
          </span>
          <span className="text-[12px] text-ink-soft">中</span>
          <select className={selCls} value={c.need ?? 0} onChange={(e) => onChange({ ...c, need: Number(e.target.value) || undefined })}>
            <option value={0}>全部</option>
            {c.keys.slice(0, -1).map((_, i) => <option key={i} value={i + 1}>至少 {i + 1} 人</option>)}
          </select>
          <span className="text-[12px] text-ink-soft">好感</span>
          <span className="inline-flex shrink-0 items-center gap-1">
            <select className={`${selCls} !max-w-none w-auto shrink-0`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as CmpOp })}>
              {CMP_OPS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
            <ConditionNumber value={c.value} onChange={(value) => onChange({ ...c, value })} />
          </span>
        </>
      )}
      {c.kind === "flag" && (
        <>
          <input className={`${numCls} !w-28 !min-w-0`} list={COUNTER_LIST_ID} placeholder="计数器名，如 高压天数" value={c.key} maxLength={24} onChange={(e) => onChange({ ...c, key: e.target.value.trim() })} />
          <span className="inline-flex shrink-0 items-center gap-1">
            <select className={`${selCls} !max-w-none w-auto shrink-0`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as CmpOp })}>
              {CMP_OPS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
            </select>
            <ConditionNumber value={c.value} onChange={(value) => onChange({ ...c, value })} />
          </span>
        </>
      )}

      {numeric && (
        // 功能注释：比较符与数值绑成一组，窄栏也不拆成两行
        <span className="inline-flex shrink-0 items-center gap-1">
          <select className={`${selCls} !max-w-none w-auto shrink-0`} value={c.op} onChange={(e) => onChange({ ...c, op: e.target.value as CmpOp })}>
            {CMP_OPS.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
          </select>
          <ConditionNumber value={c.value} onChange={(value) => onChange({ ...c, value })} />
        </span>
      )}
      </div>

      {/* 功能注释：删除钮钉在行右侧，不跟字段一起换行，避免窄栏里「写了条件却找不到删除」 */}
      {c.kind !== "group" && (
        <button type="button" onClick={onDelete} className={delBtn} aria-label="删除条件">删除</button>
      )}
    </div>
  );
}

export function EffectRow({ ef, onChange, onDelete }: { ef: FixedEffect; onChange: (e: FixedEffect) => void; onDelete: () => void }) {
  const numeric = ef.kind === "stat" || ef.kind === "metric" || ef.kind === "rel";
  // 功能注释：模组编辑器内（有 DraftRefs）所有下拉只读当前表单；空列表就保持空
  const draftRefs = useDraftRefs();
  const srcs = draftRefs?.srcs;
  const roomOpts = draftRefs ? draftRefs.rooms : LOCATIONS.map((l) => ({ id: l.id, name: l.name }));
  const itemOpts = draftRefs ? draftRefs.items : ALL_ITEMS.map((i) => ({ id: i.id, name: i.name }));
  const peopleList = draftRefs ? draftRefs.people : PEOPLE.map((p) => ({ id: p.id, name: p.name }));
  const factionOpts = draftRefs ? (draftRefs.factions ?? []) : liveFactions().map((f) => ({ id: f.id, name: f.name }));
  // 功能注释：声望条件 / 效果属于「阵营声望」玩法；编辑器草稿看本作品是否添加，游玩态看当前世界
  const repOn = draftRefs ? !!draftRefs.factionRep : feature("factionRep");
  const attrOpts = attrOptsOf(srcs);
  const attrDefs = draftRefs ? draftRefs.attrs : undefined;
  const ek = "key" in ef ? ef.key : "";
  const keyOpts = (opts: { v: string; l: string }[]) => (
    <>
      {!opts.some((o) => o.v === ek) && <option value={ek}>{ek ? `已失效：${ek}` : "（请选择）"}</option>}
      {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
    </>
  );
  const hasPeople = peopleList.length > 0;
  const hasRooms = roomOpts.length > 0;
  const hasItems = itemOpts.length > 0;
  const showModVar = hasExtList("vars") || ef.kind === "modVar";
  const showModAction = hasExtList("actions") || ef.kind === "modAction";
  const showModCall = exportOptions("actions").length > 0 || ef.kind === "modCall";
  const modBroken = (ef.kind === "modVar" && !hasExtList("vars"))
    || (ef.kind === "modAction" && !hasExtList("actions"))
    || (ef.kind === "modCall" && !exportOptions("actions").length);
  const delBtn = "shrink-0 self-center rounded-lg border border-danger/30 bg-danger/5 px-2.5 py-1 text-[12px] font-semibold text-danger transition hover:bg-danger/10";
  return (
    <div className="flex items-start gap-1.5 rounded-lg bg-paper/50 px-2 py-1.5">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
      <select className={selCls} value={ef.kind === "metric" ? "stat" : ef.kind} onChange={(e) => {
        const k = e.target.value as FixedEffect["kind"];
        const first = attrOpts[0];
        onChange(k === "stat" ? { kind: first?.kind ?? "stat", key: first?.key ?? "", delta: 1 } as FixedEffect : defaultEffect(e.target.value as FixedEffect["kind"], draftRefs));
      }}>
        <optgroup label="常用">
          <option value="stat">增减属性</option>
          <option value="flag">规则变量</option>
          <option value="memory">记忆标记</option>
          <option value="audio">音频</option>
        </optgroup>
        <optgroup label="人物 · 地点 · 物品">
          {(hasPeople || ef.kind === "rel") && <option value="rel">NPC 关系</option>}
          {(hasItems || ef.kind === "addItem") && <option value="addItem">获得物品</option>}
          {(hasItems || ef.kind === "removeItem") && <option value="removeItem">移除物品</option>}
          {(hasRooms || ef.kind === "unlockLocation") && <option value="unlockLocation">解锁地点</option>}
        </optgroup>
        {repOn && (
          <optgroup label="势力">
            <option value="faction">阵营声望</option>
          </optgroup>
        )}
        {(showModVar || showModAction || showModCall) && (
          <optgroup label="功能扩展 MOD（需先导入扩展包）">
            {showModVar && <option value="modVar">扩展 · 私有变量</option>}
            {showModAction && <option value="modAction">扩展 · 内部动作</option>}
            {showModCall && <option value="modCall">扩展 · 导出动作</option>}
          </optgroup>
        )}
      </select>
      {modBroken && (
        <button
          type="button"
          className="rounded-full border border-jade/40 bg-jade/10 px-2 py-0.5 text-[11px] font-semibold text-jade hover:bg-jade/15"
          onClick={() => onChange(defaultEffect("flag", draftRefs))}
          title="改成「规则变量」"
        >
          改用常用效果
        </button>
      )}
      {ef.kind === "modVar" && (
        <>
          <ModRefPicker mod={ef.mod} value={ef.key} list="vars" onChange={(mod, key) => onChange({ ...ef, mod, key })} />
          <select className={selCls} value={ef.set ? "set" : "add"} onChange={(e) => onChange({ ...ef, set: e.target.value === "set" || undefined })}>
            <option value="add">增减</option>
            <option value="set">设为</option>
          </select>
          <input type="number" className={numCls} value={ef.delta} onChange={(e) => onChange({ ...ef, delta: Number(e.target.value) || 0 })} />
        </>
      )}
      {ef.kind === "modAction" && <ModRefPicker mod={ef.mod} value={ef.id} list="actions" onChange={(mod, id) => onChange({ ...ef, mod, id })} />}
      {ef.kind === "modCall" && (
        <>
          <ModExportPicker kind="actions" mod={ef.mod} id={ef.id} onChange={(mod, id) => onChange({ kind: "modCall", mod, id })} />
          <ArgsEditor params={exportOptions("actions").find((o) => o.mod === ef.mod && o.id === ef.id)?.params ?? []} value={ef.args} onChange={(args) => onChange({ ...ef, args })} />
        </>
      )}
      {ef.kind === "audio" && (
        <>
          <select className={selCls} value={ef.op} onChange={(e) => onChange({ ...ef, op: e.target.value as typeof ef.op })} aria-label="音频动作">
            <option value="play">播放音频</option>
            <option value="stop">停止指定音频</option>
            <option value="stopAll">停止全部音频</option>
            <option value="switchBgm">平滑切换 BGM</option>
            <option value="volume">调整音量</option>
          </select>
          {ef.op !== "stopAll" && <AudioPicker value={ef.id} kind={ef.op === "switchBgm" ? "bgm" : undefined} empty={ef.op === "volume" ? "（当前 BGM）" : "（请选择音频）"} className={selCls} onChange={(id) => onChange({ ...ef, id })} />}
          {(ef.op === "play" || ef.op === "switchBgm" || ef.op === "volume") && (
            <label className="flex items-center gap-1 text-[11.5px] text-ink-soft">音量
              <input type="number" min={0} max={100} className={numCls} value={Math.round((ef.volume ?? 1) * 100)} onChange={(e) => onChange({ ...ef, volume: Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100 })} />%</label>
          )}
          <label className="flex items-center gap-1 text-[11.5px] text-ink-soft">{ef.op === "volume" ? "渐变" : ef.op === "play" || ef.op === "switchBgm" ? "淡入" : "淡出"}
            <input type="number" min={0} step={100} className={numCls} placeholder="默认" value={ef.fade ?? ""} onChange={(e) => onChange({ ...ef, fade: e.target.value === "" ? undefined : Math.max(0, Number(e.target.value) || 0) })} />ms</label>
        </>
      )}
      {ef.kind === "modEmit" && <span className="text-[11.5px] text-ink-soft">广播「{ef.event || "未选"}」：只能在 MOD 内部动作里使用</span>}

      {ef.kind === "faction" && (
        <>
          <select className={selCls} value={ef.key} onChange={(e) => onChange({ ...ef, key: e.target.value })}>
            {!factionOpts.some((f) => f.id === ef.key) && <option value={ef.key}>{ef.key ? `已失效：${ef.key}` : "（先在「阵营派系」添加）"}</option>}
            {factionOpts.map((f) => <option key={f.id} value={f.id}>{f.name || "（未命名阵营）"}</option>)}
          </select>
          <input type="number" className={numCls} value={ef.delta} onChange={(e) => onChange({ ...ef, delta: Number(e.target.value) || 0 })} />
        </>
      )}
      {ef.kind === "memory" && (
        <>
          <select className={selCls} value={ef.clear ? "clear" : "set"} onChange={(e) => onChange({ ...ef, clear: e.target.value === "clear" || undefined })}>
            <option value="set">记下</option>
            <option value="clear">抹去</option>
          </select>
          <input className={`${numCls} !w-36`} placeholder="标记名，如 救过流浪猫" value={ef.key} maxLength={24} onChange={(e) => onChange({ ...ef, key: e.target.value.trim() })} />
        </>
      )}
      {ef.kind === "flag" && (
        <>
          <input className={`${numCls} !w-28`} list={COUNTER_LIST_ID} placeholder="计数器名，如 高压天数" value={ef.key} maxLength={24} onChange={(e) => onChange({ ...ef, key: e.target.value.trim() })} />
          <select className={selCls} value={ef.set ? "set" : "add"} onChange={(e) => onChange({ ...ef, set: e.target.value === "set" || undefined })}>
            <option value="add">增减</option>
            <option value="set">设为</option>
          </select>
          <input type="number" className={numCls} value={ef.delta} onChange={(e) => onChange({ ...ef, delta: Number(e.target.value) || 0 })} />
        </>
      )}
      {(ef.kind === "stat" || ef.kind === "metric") && (
        <AttrPicker kind={ef.kind} attrKey={ef.key} opts={attrOpts} attrs={attrDefs} onPick={(kind, key) => onChange({ ...ef, kind, key })} />
      )}
      {ef.kind === "rel" && (
        <select className={selCls} value={ef.key} onChange={(e) => onChange({ ...ef, key: e.target.value })}>
          {keyOpts(peopleList.map((p) => ({ v: p.id, l: p.name })))}
        </select>
      )}
      {(ef.kind === "addItem" || ef.kind === "removeItem") && (
        <select className={selCls} value={ef.key} onChange={(e) => onChange({ ...ef, key: e.target.value })}>
          {keyOpts(itemOpts.map((it) => ({ v: it.id, l: it.name })))}
        </select>
      )}
      {ef.kind === "unlockLocation" && (
        <select className={selCls} value={ef.key} onChange={(e) => onChange({ ...ef, key: e.target.value })}>
          {keyOpts(roomOpts.map((l) => ({ v: l.id, l: l.name })))}
        </select>
      )}

      {numeric && (
        <input type="number" className={numCls} value={ef.delta} onChange={(e) => onChange({ ...ef, delta: Number(e.target.value) || 0 })} />
      )}
      </div>

      {/* 功能注释：删除钮钉在行右侧，不跟字段一起换行 */}
      <button type="button" onClick={onDelete} className={delBtn} aria-label="删除效果">删除</button>
    </div>
  );
}

