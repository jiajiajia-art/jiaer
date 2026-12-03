/* 世界书依赖（地点 / 人物）与「详细设定 / 节日 → 世界书」合并。
 * 创作者一条设定只写进 worldBook；地点 / 人物为可选挂靠，未挂也能保存。
 * 运行时：地点/人物只过滤，不单独触发；关键词命中才注入，蓝灯除外。 */
import type { Festival, LoreChar, LoreRegion, WorldBookEntry } from "./types.ts";
import { asTrimmedString } from "./asTrimmedString.ts";
import { keywordTexts } from "./worldBookKeywords.ts";

const txt = (raw: unknown) => asTrimmedString(raw);

/** 功能注释：统一读出地点依赖；兼容旧 scope/scopeId */
export function worldBookBindRooms(e: WorldBookEntry): string[] {
  if (Array.isArray(e.bindRooms) && e.bindRooms.length) {
    return [...new Set(e.bindRooms.map(String).map((s) => s.trim()).filter(Boolean))];
  }
  if (e.scope === "room" && e.scopeId) return [String(e.scopeId)];
  return [];
}

/** 功能注释：统一读出人物依赖；兼容旧 scope/scopeId */
export function worldBookBindNpcs(e: WorldBookEntry): string[] {
  if (Array.isArray(e.bindNpcs) && e.bindNpcs.length) {
    return [...new Set(e.bindNpcs.map(String).map((s) => s.trim()).filter(Boolean))];
  }
  if (e.scope === "npc" && e.scopeId) return [String(e.scopeId)];
  return [];
}

/** 功能注释：是否已挂至少一个本作品地点或人物 */
export function worldBookHasDeps(e: WorldBookEntry): boolean {
  return worldBookBindRooms(e).length > 0 || worldBookBindNpcs(e).length > 0;
}

/** 功能注释：运行时依赖命中（地点 / 人物 OR）。roomPath = 当前点的祖先链，子地点也算身处挂靠点。 */
export function worldBookDepHit(
  e: WorldBookEntry,
  opts: { room?: string; roomPath?: string[]; npcIds?: string[] },
): boolean {
  const rooms = worldBookBindRooms(e);
  const npcs = worldBookBindNpcs(e);
  if (!rooms.length && !npcs.length) return false;
  const path = opts.roomPath ?? [];
  const roomOk = rooms.length > 0 && !!opts.room && (
    rooms.includes(opts.room) || rooms.some((id) => path.includes(id))
  );
  const npcOk = npcs.length > 0 && (opts.npcIds ?? []).some((id) => npcs.includes(id));
  return roomOk || npcOk;
}

/** 功能注释：写入依赖，并回填旧 scope 字段，方便旧版检索仍可读 */
export function withWorldBookDeps(
  e: WorldBookEntry,
  rooms: string[],
  npcs: string[],
): WorldBookEntry {
  const bindRooms = [...new Set(rooms.map(String).map((s) => s.trim()).filter(Boolean))];
  const bindNpcs = [...new Set(npcs.map(String).map((s) => s.trim()).filter(Boolean))];
  const next: WorldBookEntry = { ...e, bindRooms: bindRooms.length ? bindRooms : undefined, bindNpcs: bindNpcs.length ? bindNpcs : undefined };
  if (bindRooms.length === 1 && !bindNpcs.length) {
    next.scope = "room";
    next.scopeId = bindRooms[0];
  } else if (bindNpcs.length === 1 && !bindRooms.length) {
    next.scope = "npc";
    next.scopeId = bindNpcs[0];
  } else {
    // 多依赖或空依赖：不再用单一 scope 表达
    delete next.scope;
    delete next.scopeId;
  }
  return next;
}

/**
 * 功能注释：地点/人物已改为可选，保存不再因未挂依赖报错。
 * 保留函数供旧调用方与单测；恒返回空数组。
 */
export function worldBookMissingDepsErrors(_list: WorldBookEntry[] | undefined): string[] {
  return [];
}

const uid = (p: string) => `${p}_${Math.random().toString(36).slice(2, 8)}`;

function nodeEntry(
  id: string,
  name: string,
  brief: string,
  detail: string,
  keywords: string[] | undefined,
  rooms: string[],
  npcs: string[],
): WorldBookEntry | null {
  const title = txt(name);
  const content = txt(detail) || txt(brief);
  if (!title && !content) return null;
  const keys = [...keywordTexts(keywords), title].filter(Boolean);
  const hasDep = rooms.length > 0 || npcs.length > 0;
  // 功能注释：没有可挂靠的地点/人物时先停用，避免合并后卡住保存
  return withWorldBookDeps(
    {
      id,
      title: title || "未命名设定",
      keywords: [...new Set(keys)],
      content: content || title,
      enabled: hasDep,
      mode: "keyword",
      order: 100,
      probability: 100,
    },
    rooms,
    npcs,
  );
}

/** 功能注释：把「详细设定」树展平成世界书条目（地区 / 势力 / 角色各一条） */
export function loreToWorldBook(regions: LoreRegion[] | undefined): WorldBookEntry[] {
  const out: WorldBookEntry[] = [];
  for (const r of regions ?? []) {
    const rooms = (Array.isArray(r.rooms) ? r.rooms : []).map(String).filter(Boolean);
    const region = nodeEntry(`wb_lore_${r.id}`, r.name, r.brief, r.detail, r.keywords, rooms, []);
    if (region) out.push(region);
    const pushChars = (chars: LoreChar[] | undefined, inheritRooms: string[]) => {
      for (const c of chars ?? []) {
        const npcs = c.npcId ? [String(c.npcId)] : [];
        const entry = nodeEntry(`wb_lore_${c.id}`, c.name, c.brief, c.detail, c.keywords, inheritRooms, npcs);
        if (entry) out.push(entry);
      }
    };
    for (const f of r.factions ?? []) {
      const faction = nodeEntry(`wb_lore_${f.id}`, f.name, f.brief, f.detail, f.keywords, rooms, []);
      if (faction) out.push(faction);
      pushChars(f.chars, rooms);
    }
    pushChars(r.chars, rooms);
  }
  return out;
}

/** 功能注释：节日并入世界书正文；依赖需作者补挂（旧节日无地点） */
export function festivalsToWorldBook(list: Festival[] | undefined): WorldBookEntry[] {
  const out: WorldBookEntry[] = [];
  for (const f of list ?? []) {
    const name = txt(f.name);
    const detail = txt(f.detail) || txt(f.brief);
    if (!name && !detail) continue;
    const head = [`日期 ${txt(f.date) || "—"}${(f.days ?? 1) > 1 ? `，持续 ${f.days} 天` : ""}`, txt(f.brief)].filter(Boolean).join("\n");
    // 功能注释：旧节日无地点依赖；先停用写入世界书，作者挂地点/人物后再启用
    out.push({
      id: `wb_fest_${f.id}`,
      title: name || "节日",
      keywords: [...new Set([name, ...keywordTexts(f.keywords)].filter(Boolean))],
      content: [head, detail].filter(Boolean).join("\n"),
      enabled: false,
      mode: "keyword",
      order: 100,
      probability: 100,
    });
  }
  return out;
}

export type FoldableWorldContent = {
  worldBook?: WorldBookEntry[];
  lore?: LoreRegion[];
  festivals?: Festival[];
};

/** 功能注释：把 lore / festivals 合并进 worldBook，并清掉另两处，保证只存一份 */
export function foldLoreFestivalsIntoWorldBook<T extends FoldableWorldContent>(content: T): T {
  const lore = content.lore;
  const festivals = content.festivals;
  if (!lore?.length && !festivals?.length) return content;
  const existing = content.worldBook ?? [];
  const ids = new Set(existing.map((e) => e.id));
  const merged = [...existing];
  for (const e of [...loreToWorldBook(lore), ...festivalsToWorldBook(festivals)]) {
    if (ids.has(e.id)) continue;
    ids.add(e.id);
    merged.push(e);
  }
  const next = { ...content, worldBook: merged.length ? merged : undefined };
  delete next.lore;
  delete next.festivals;
  return next;
}

/**
 * 功能注释：玩家菜单是否可见该条目。
 * 缺省常驻可见；仅 showInGame === false 隐藏。玩家自建 _player、剧情记忆 _mem 始终可见。
 */
export function isWorldBookPlayerVisible(
  e: Pick<WorldBookEntry, "showInGame" | "_mem" | "_player"> | null | undefined,
): boolean {
  if (!e) return false;
  if (e._mem === true || e._player === true) return true;
  return e.showInGame !== false;
}

/**
 * 功能注释：玩家世界书列表——作者常驻公开 / 玩家自建 / 剧情记忆，按 order 升序。
 * 与 AI 注入的 enabled 无关：可只给玩家看、不每轮注入。
 */
export function listPlayerVisibleWorldBook(
  list: WorldBookEntry[] | null | undefined,
): WorldBookEntry[] {
  return [...(list ?? [])]
    .filter((e) => isWorldBookPlayerVisible(e) && (String(e.title || "").trim() || String(e.content || "").trim()))
    .sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
}

/** 新条目默认壳（地点/人物可选，未挂也能保存；游戏内展示默认开 / 常驻） */
export function blankWorldBookEntry(order = 100): WorldBookEntry {
  return {
    id: uid("wb"),
    title: "新条目",
    keywords: [],
    content: "",
    enabled: true,
    showInGame: true,
    mode: "keyword",
    order,
    probability: 100,
  };
}

/** 功能注释：玩家在游戏内自建的世界书条目（可见、默认可注入） */
export function blankPlayerWorldBookEntry(order = 100): WorldBookEntry {
  return {
    ...blankWorldBookEntry(order),
    title: "我的设定",
    showInGame: true,
    _player: true,
    enabled: true,
    mode: "keyword",
  };
}
