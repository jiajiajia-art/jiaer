/**
 * 功能注释：编辑器「AI 补全 / 从现有设定提取」纯逻辑。
 * 优先补空字段、按名复用已有地点/人物/势力；疑似重复与已有字段覆盖留给作者确认后再写入。
 */
import { asTrimmedString } from "./asTrimmedString.ts";
import type { StartFaction } from "../game/data";
import type { CustomEnding } from "./types";
import type { PersonContent, RoomContent } from "../worlds/star2005/content";

export type ModuleAiKind = "factions" | "npcs" | "rooms" | "endings";

export type NamedRef = { id: string; name: string };

export type ModuleAiWorldContext = {
  title?: string;
  setting?: string;
  scriptTone?: string;
  worldBook?: { title?: string; keywords?: string; content?: string }[];
  rooms: NamedRef[];
  npcs: NamedRef[];
  factions: NamedRef[];
  endings: NamedRef[];
};

/** 功能注释：字段级写入计划——empty 直接填；overwrite 须作者确认；duplicate 须选复用或新建 */
export type ModuleAiFieldFill = {
  entityId: string;
  field: string;
  label: string;
  from: string;
  to: string;
  kind: "empty" | "overwrite";
};

export type ModuleAiDuplicate = {
  proposedName: string;
  existingId: string;
  existingName: string;
  entityKind: ModuleAiKind;
  /** 功能注释：AI 想新建的临时 id；选「新建」时用；选「复用」则整条丢弃或改挂已有 id */
  proposedId: string;
};

export type ModuleAiMergePlan = {
  module: ModuleAiKind;
  fills: ModuleAiFieldFill[];
  duplicates: ModuleAiDuplicate[];
  /** 功能注释：解析后、尚未按作者决定落盘的候选实体（含临时 id） */
  proposed: unknown[];
  /** 功能注释：补全时禁止新增地点；若 AI 仍吐出新地点名，列入此警告（验收：地点列表不增重复） */
  blockedNewRooms: string[];
  summary: string;
};

export type ModuleAiMergeDecisions = {
  /** fieldKey = `${entityId}::${field}` → true 表示允许覆盖 */
  overwrite: Record<string, boolean>;
  /** proposedId → 'reuse' | 'create'；缺省按 reuse（更安全） */
  duplicates: Record<string, "reuse" | "create">;
};

const FIELD_KEY = (entityId: string, field: string) => `${entityId}::${field}`;

/** 功能注释：规范化名称，便于「皇觉寺」与「皇觉寺 」等命中同一条 */
export function normalizeEntityName(raw: unknown): string {
  return asTrimmedString(raw)
    .replace(/[\s\u3000]+/g, "")
    .replace(/[（(].*?[）)]/g, "")
    .toLowerCase();
}

/** 功能注释：按规范化名建索引；同名多条时保留先出现的 id */
export function buildNameIndex(rows: NamedRef[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const r of rows) {
    const id = asTrimmedString(r.id);
    const key = normalizeEntityName(r.name);
    if (!id || !key || m.has(key)) continue;
    m.set(key, id);
  }
  return m;
}

/**
 * 功能注释：把 AI 返回的地点引用（id 或中文名）对回已有 rooms id；对不上的记入 unresolved（禁止悄悄新建地点）。
 */
export function resolveRoomRefs(
  refs: unknown,
  rooms: NamedRef[],
): { ids: string[]; unresolved: string[] } {
  const byId = new Set(rooms.map((r) => r.id).filter(Boolean));
  const byName = buildNameIndex(rooms);
  const list = Array.isArray(refs) ? refs : refs == null ? [] : [refs];
  const ids: string[] = [];
  const unresolved: string[] = [];
  for (const item of list) {
    const v = asTrimmedString(item);
    if (!v) continue;
    const hit = byId.has(v) ? v : byName.get(normalizeEntityName(v)) || "";
    if (hit) {
      if (!ids.includes(hit)) ids.push(hit);
    } else if (!unresolved.includes(v)) {
      unresolved.push(v);
    }
  }
  return { ids, unresolved };
}

function isBlank(v: unknown): boolean {
  if (v == null) return true;
  if (typeof v === "string") return !v.trim();
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "number") return !Number.isFinite(v);
  return false;
}

function parseJsonLoose(raw: string): unknown {
  const t = String(raw ?? "").trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence ? fence[1].trim() : t;
  const arrStart = body.indexOf("[");
  const objStart = body.indexOf("{");
  let slice = body;
  if (arrStart >= 0 && (objStart < 0 || arrStart < objStart)) {
    const end = body.lastIndexOf("]");
    if (end > arrStart) slice = body.slice(arrStart, end + 1);
  } else if (objStart >= 0) {
    const end = body.lastIndexOf("}");
    if (end > objStart) slice = body.slice(objStart, end + 1);
  }
  return JSON.parse(slice);
}

/** 功能注释：从 LLM 文本取出数组；允许顶层数组或 {factions|npcs|rooms|endings|items|list} */
export function extractModuleAiList(raw: string, module: ModuleAiKind): Record<string, unknown>[] {
  const parsed = parseJsonLoose(raw);
  const pick = (v: unknown): Record<string, unknown>[] => {
    if (!Array.isArray(v)) return [];
    return v.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x));
  };
  if (Array.isArray(parsed)) return pick(parsed);
  if (!parsed || typeof parsed !== "object") return [];
  const o = parsed as Record<string, unknown>;
  const keys = [module, "items", "list", "data", "entries"];
  for (const k of keys) {
    const hit = pick(o[k]);
    if (hit.length) return hit;
  }
  // 功能注释：rooms 偶发写成对象 map
  if (module === "rooms" && o.rooms && typeof o.rooms === "object" && !Array.isArray(o.rooms)) {
    return Object.entries(o.rooms as Record<string, unknown>).map(([id, row]) => {
      const r = row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>) : {};
      return { id, ...r };
    });
  }
  return [];
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 4)}`;
}

function contextBlock(ctx: ModuleAiWorldContext): string {
  const book = (ctx.worldBook ?? [])
    .slice(0, 8)
    .map((w) => {
      const t = asTrimmedString(w.title) || "条目";
      const body = asTrimmedString(w.content).slice(0, 120);
      return `- ${t}${body ? `：${body}` : ""}`;
    })
    .join("\n");
  return [
    ctx.title ? `作品名：${ctx.title}` : "",
    ctx.setting ? `故事设定：${asTrimmedString(ctx.setting).slice(0, 800)}` : "",
    ctx.scriptTone ? `系统提示词（节选）：\n${asTrimmedString(ctx.scriptTone).slice(0, 2500)}` : "",
    book ? `世界书：\n${book}` : "",
    `已有地点（必须按 id 或名称引用，禁止新建同名地点）：${ctx.rooms.map((r) => `${r.id}=${r.name}`).join("、") || "（无）"}`,
    `已有人物：${ctx.npcs.map((n) => `${n.id}=${n.name}`).join("、") || "（无）"}`,
    `已有势力：${ctx.factions.map((f) => `${f.id}=${f.name}`).join("、") || "（无）"}`,
    `已有结局：${ctx.endings.map((e) => `${e.id}=${e.name}`).join("、") || "（无）"}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 功能注释：按模块拼 AI 补全系统提示——优先补空字段；势力范围只能引用已有地点 id/名。
 */
export function buildModuleAiCompleteSystemPrompt(
  module: ModuleAiKind,
  ctx: ModuleAiWorldContext,
  opts?: { focusId?: string; focusName?: string },
): string {
  const focus =
    opts?.focusId || opts?.focusName
      ? `本次只补全当前条目：id=${opts.focusId || "?"} 名=${opts.focusName || "?"}。不要改其他条目，也不要新增无关条目。`
      : "可补全本模块多条空字段；若需新增条目，名称不得与已有地点/人物/势力重复。";

  const schemas: Record<ModuleAiKind, string> = {
    factions: `输出 JSON 数组 startFactions[]：{"id","name","desc?","tags?","rooms?"}。rooms 只能填上方「已有地点」的 id 或中文名（如皇觉寺）；禁止编造新地点。`,
    npcs: `输出 JSON 数组 npcs[]：{"id","name","role?","gender?","age?","bio?","home?","tags?","factionId?","relation?"}。home 只能是已有地点 id/名；factionId 只能是已有势力 id/名。`,
    rooms: `输出 JSON 数组 rooms[]：{"id","name","desc?","parent?","mapId?"}。同名地点必须复用已有 id，禁止再造一条「皇觉寺」。parent 只能是已有地点 id/名。`,
    endings: `输出 JSON 数组 endings[]：{"id","title","body","badge?","conds?"}。conds 可空数组；有条件时用已有属性/人物 id。`,
  };

  return `你是互动小说编辑器助手。任务：AI 补全「${module}」模块结构化字段。
${focus}
硬性规则：
1. 优先填写当前条目的空字段；已有非空字段不要改写（除非条目几乎为空）。
2. 引用地点/人物/势力时优先用上方名单的 id 或完全一致的中文名；禁止新增与已有同名的地点。
3. 只输出一个 \`\`\`json 代码块，内容为数组，不要其他说明。
${schemas[module]}

${contextBlock(ctx)}`;
}

/**
 * 功能注释：从系统提示词 / 世界书提取结构化条目；仍禁止悄悄新建已有同名地点。
 */
export function buildExtractFromSettingsSystemPrompt(
  modules: ModuleAiKind[],
  ctx: ModuleAiWorldContext,
): string {
  const want = modules.join("、");
  return `你是互动小说编辑器助手。任务：从系统提示词与世界书中提取结构化设定，写入表单字段。
只提取明确出现的势力、人物、地点、结局；禁止臆造。
地点：若上方「已有地点」已有同名（如皇觉寺），输出时必须用已有 id，禁止再新增一条。
势力范围 rooms、人物 home/factionId 同理，只能引用已有 id 或中文名。
只输出一个 \`\`\`json 代码块，对象形如：
{"factions":[...],"npcs":[...],"rooms":[...],"endings":[...]}
本次需要提取的模块：${want}。不需要的模块给空数组。

${contextBlock(ctx)}`;
}

/** 功能注释：结构化条目很少、但系统提示词/设定较长时，展示「从现有设定提取」入口 */
export function shouldOfferExtractFromSettings(input: {
  scriptTone?: string;
  setting?: string;
  factionCount: number;
  npcCount: number;
  roomCount: number;
  endingCount: number;
}): boolean {
  const prose = `${asTrimmedString(input.scriptTone)}\n${asTrimmedString(input.setting)}`.trim();
  if (prose.length < 120) return false;
  const structured = input.factionCount + input.npcCount + input.roomCount + input.endingCount;
  // 功能注释：已有较完整结构时不强推提取；缺模块或几乎空表才提示
  if (structured >= 8 && input.factionCount > 0 && input.npcCount > 0 && input.roomCount > 0) return false;
  return input.factionCount === 0 || input.npcCount === 0 || input.roomCount === 0 || input.endingCount === 0;
}

function factionRow(raw: Record<string, unknown>, fallbackId?: string): StartFaction {
  const id = asTrimmedString(raw.id) || fallbackId || uid("fac");
  const name = asTrimmedString(raw.name) || asTrimmedString(raw.title);
  const tagsRaw = raw.tags;
  const tags = Array.isArray(tagsRaw)
    ? tagsRaw.map((t) => asTrimmedString(t)).filter(Boolean)
    : asTrimmedString(tagsRaw)
        .split(/[、,，]/)
        .map((t) => t.trim())
        .filter(Boolean);
  return {
    id,
    name,
    desc: asTrimmedString(raw.desc) || asTrimmedString(raw.简介) || undefined,
    tags: tags.length ? tags : undefined,
    rooms: Array.isArray(raw.rooms) ? raw.rooms.map((x) => asTrimmedString(x)).filter(Boolean) : undefined,
  };
}

function npcRow(raw: Record<string, unknown>, fallbackId?: string): Partial<PersonContent> & { id: string; name: string } {
  const id = asTrimmedString(raw.id) || fallbackId || uid("npc");
  const tags = Array.isArray(raw.tags) ? raw.tags.map((t) => asTrimmedString(t)).filter(Boolean) : undefined;
  const ageNum = Number(raw.age);
  return {
    id,
    name: asTrimmedString(raw.name),
    role: asTrimmedString(raw.role) || undefined,
    gender: asTrimmedString(raw.gender) || undefined,
    age: Number.isFinite(ageNum) && ageNum > 0 ? Math.floor(ageNum) : undefined,
    bio: asTrimmedString(raw.bio) || undefined,
    home: asTrimmedString(raw.home) || undefined,
    factionId: asTrimmedString(raw.factionId) || asTrimmedString(raw.faction) || undefined,
    relation: asTrimmedString(raw.relation) || undefined,
    tags: tags?.length ? tags : undefined,
  };
}

function roomRow(raw: Record<string, unknown>, fallbackId?: string): { id: string; name: string; desc?: string; parent?: string; mapId?: string } {
  return {
    id: asTrimmedString(raw.id) || fallbackId || uid("room"),
    name: asTrimmedString(raw.name),
    desc: asTrimmedString(raw.desc) || undefined,
    parent: asTrimmedString(raw.parent) || undefined,
    mapId: asTrimmedString(raw.mapId) || undefined,
  };
}

function endingRow(raw: Record<string, unknown>, fallbackId?: string): CustomEnding {
  const conds = Array.isArray(raw.conds) ? (raw.conds as CustomEnding["conds"]) : [];
  return {
    id: asTrimmedString(raw.id) || fallbackId || uid("end"),
    title: asTrimmedString(raw.title) || asTrimmedString(raw.name),
    body: asTrimmedString(raw.body) || asTrimmedString(raw.desc) || "",
    badge: asTrimmedString(raw.badge) || undefined,
    conds: Array.isArray(conds) ? conds : [],
  };
}

function existingFactionFields(f: StartFaction): Record<string, string> {
  return {
    name: f.name || "",
    desc: f.desc || "",
    tags: (f.tags ?? []).join("、"),
    rooms: (f.rooms ?? []).join(","),
  };
}

function existingNpcFields(n: PersonContent): Record<string, string> {
  return {
    name: n.name || "",
    role: n.role || "",
    gender: n.gender || "",
    age: typeof n.age === "number" ? String(n.age) : "",
    bio: n.bio || "",
    home: n.home || "",
    factionId: n.factionId || "",
    relation: n.relation || "",
    tags: (n.tags ?? []).join("、"),
  };
}

function existingRoomFields(id: string, r: RoomContent): Record<string, string> {
  return {
    name: r.name || id,
    desc: r.desc || "",
    parent: r.parent || "",
    mapId: r.mapId || "",
  };
}

function existingEndingFields(e: CustomEnding): Record<string, string> {
  return {
    title: e.title || "",
    body: e.body || "",
    badge: e.badge || "",
  };
}

function pushFill(
  fills: ModuleAiFieldFill[],
  entityId: string,
  field: string,
  label: string,
  from: string,
  to: string,
) {
  if (!to || from === to) return;
  fills.push({
    entityId,
    field,
    label,
    from,
    to,
    kind: isBlank(from) ? "empty" : "overwrite",
  });
}

/**
 * 功能注释：势力补全计划——rooms 强制对回已有地点；同名势力进 duplicates；空字段进 fills。
 */
export function planFactionAiMerge(
  existing: StartFaction[],
  proposedRaw: Record<string, unknown>[],
  rooms: NamedRef[],
  opts?: { focusId?: string },
): ModuleAiMergePlan {
  const fills: ModuleAiFieldFill[] = [];
  const duplicates: ModuleAiDuplicate[] = [];
  const blockedNewRooms: string[] = [];
  const byId = new Map(existing.map((f) => [f.id, f]));
  const byName = buildNameIndex(existing.map((f) => ({ id: f.id, name: f.name })));
  const proposed: StartFaction[] = [];

  for (const raw of proposedRaw) {
    let row = factionRow(raw);
    if (opts?.focusId) row = { ...row, id: opts.focusId };
    const aiId = row.id;
    const nameKey = normalizeEntityName(row.name);
    const nameHit = nameKey ? byName.get(nameKey) : undefined;
    const idHit = byId.get(aiId);

    // 功能注释：疑似重复——AI 新 id 但名称已存在；计划先按已有 id 算字段差，作者可改选新建
    if (!opts?.focusId && !idHit && nameHit && nameHit !== aiId) {
      duplicates.push({
        proposedName: row.name,
        existingId: nameHit,
        existingName: byId.get(nameHit)?.name || nameHit,
        entityKind: "factions",
        proposedId: aiId,
      });
    }

    const resolved = resolveRoomRefs(row.rooms, rooms);
    for (const u of resolved.unresolved) {
      if (!blockedNewRooms.includes(u)) blockedNewRooms.push(u);
    }
    row = { ...row, rooms: resolved.ids.length ? resolved.ids : undefined };

    // 功能注释：同名默认落到已有 id，保证补全/空字段判断对照作者现有条目
    const targetId = opts?.focusId || idHit?.id || nameHit || aiId;
    const cur = byId.get(targetId);
    const nextFields = existingFactionFields(row);
    if (cur) {
      const prev = existingFactionFields(cur);
      for (const field of ["desc", "tags", "rooms", "name"] as const) {
        pushFill(fills, targetId, field, field === "rooms" ? "势力范围" : field === "desc" ? "简介" : field === "tags" ? "别称" : "势力名", prev[field], nextFields[field]);
      }
      proposed.push({ ...cur, ...row, id: targetId, rooms: row.rooms ?? cur.rooms });
    } else {
      proposed.push({ ...row, id: targetId });
      for (const field of ["desc", "tags", "rooms"] as const) {
        if (!isBlank(nextFields[field])) {
          pushFill(fills, targetId, field, field === "rooms" ? "势力范围" : field === "desc" ? "简介" : "别称", "", nextFields[field]);
        }
      }
    }
  }

  const emptyFills = fills.filter((f) => f.kind === "empty").length;
  const overwrites = fills.filter((f) => f.kind === "overwrite").length;
  return {
    module: "factions",
    fills,
    duplicates,
    proposed,
    blockedNewRooms,
    summary: `拟补空字段 ${emptyFills} 处${overwrites ? `，需确认覆盖 ${overwrites} 处` : ""}${duplicates.length ? `，疑似重复 ${duplicates.length} 条` : ""}${blockedNewRooms.length ? `；未识别地点 ${blockedNewRooms.length} 个已忽略（不新增）` : ""}`,
  };
}

/** 功能注释：人物补全——home/factionId 对回已有 id；同名进 duplicates */
export function planNpcAiMerge(
  existing: PersonContent[],
  proposedRaw: Record<string, unknown>[],
  rooms: NamedRef[],
  factions: NamedRef[],
  opts?: { focusId?: string },
): ModuleAiMergePlan {
  const fills: ModuleAiFieldFill[] = [];
  const duplicates: ModuleAiDuplicate[] = [];
  const blockedNewRooms: string[] = [];
  const byId = new Map(existing.map((n) => [n.id, n]));
  const byName = buildNameIndex(existing.map((n) => ({ id: n.id, name: n.name })));
  const facByName = buildNameIndex(factions);
  const facIds = new Set(factions.map((f) => f.id));
  const proposed: (Partial<PersonContent> & { id: string; name: string })[] = [];

  for (const raw of proposedRaw) {
    let row = npcRow(raw);
    if (opts?.focusId) row = { ...row, id: opts.focusId };
    const nameKey = normalizeEntityName(row.name);
    const nameHit = nameKey ? byName.get(nameKey) : undefined;
    const idHit = byId.get(row.id);
    if (!opts?.focusId && !idHit && nameHit && nameHit !== row.id) {
      duplicates.push({
        proposedName: row.name,
        existingId: nameHit,
        existingName: byId.get(nameHit)?.name || nameHit,
        entityKind: "npcs",
        proposedId: row.id,
      });
    }
    const homeRes = resolveRoomRefs(row.home ? [row.home] : [], rooms);
    for (const u of homeRes.unresolved) if (!blockedNewRooms.includes(u)) blockedNewRooms.push(u);
    row.home = homeRes.ids[0];
    const facRaw = asTrimmedString(row.factionId);
    if (facRaw) {
      row.factionId = facIds.has(facRaw) ? facRaw : facByName.get(normalizeEntityName(facRaw)) || undefined;
    }

    const targetId = opts?.focusId || idHit?.id || row.id;
    const cur = byId.get(targetId);
    const nextFields = existingNpcFields(row as PersonContent);
    if (cur) {
      const prev = existingNpcFields(cur);
      for (const field of Object.keys(nextFields)) {
        pushFill(fills, targetId, field, field, prev[field] || "", nextFields[field] || "");
      }
      proposed.push({ ...cur, ...row, id: targetId });
    } else {
      proposed.push(row);
      for (const [field, to] of Object.entries(nextFields)) {
        if (field === "name") continue;
        if (!isBlank(to)) pushFill(fills, targetId, field, field, "", to);
      }
    }
  }

  const emptyFills = fills.filter((f) => f.kind === "empty").length;
  const overwrites = fills.filter((f) => f.kind === "overwrite").length;
  return {
    module: "npcs",
    fills,
    duplicates,
    proposed,
    blockedNewRooms,
    summary: `拟补空字段 ${emptyFills} 处${overwrites ? `，需确认覆盖 ${overwrites} 处` : ""}${duplicates.length ? `，疑似重复 ${duplicates.length} 条` : ""}${blockedNewRooms.length ? `；未识别地点已忽略` : ""}`,
  };
}

/** 功能注释：地点补全——同名一律复用已有 id，禁止新增重复地点条目 */
export function planRoomAiMerge(
  existing: Record<string, RoomContent>,
  proposedRaw: Record<string, unknown>[],
  opts?: { focusId?: string },
): ModuleAiMergePlan {
  const fills: ModuleAiFieldFill[] = [];
  const duplicates: ModuleAiDuplicate[] = [];
  const blockedNewRooms: string[] = [];
  const rows = Object.entries(existing).map(([id, r]) => ({ id, name: r.name || id }));
  const byName = buildNameIndex(rows);
  const proposed: { id: string; name: string; desc?: string; parent?: string; mapId?: string }[] = [];

  for (const raw of proposedRaw) {
    let row = roomRow(raw);
    if (opts?.focusId) row = { ...row, id: opts.focusId };
    const nameHit = normalizeEntityName(row.name) ? byName.get(normalizeEntityName(row.name)) : undefined;
    const idHit = existing[row.id] ? row.id : undefined;

    if (!opts?.focusId && !idHit && nameHit) {
      // 功能注释：同名地点强制复用，不进「新建」选项，避免验收出现重复皇觉寺
      duplicates.push({
        proposedName: row.name,
        existingId: nameHit,
        existingName: existing[nameHit]?.name || nameHit,
        entityKind: "rooms",
        proposedId: row.id,
      });
      row = { ...row, id: nameHit };
    } else if (!opts?.focusId && !idHit && !nameHit && row.name) {
      // 功能注释：全新地点允许新增；记录在 proposed，由 apply 写入
      blockedNewRooms.length; // keep lint calm — new rooms allowed for rooms module
    }

    if (row.parent) {
      const parentRes = resolveRoomRefs([row.parent], rows);
      row.parent = parentRes.ids[0];
    }

    const targetId = opts?.focusId || nameHit || idHit || row.id;
    const cur = existing[targetId];
    const nextFields = existingRoomFields(targetId, {
      name: row.name,
      desc: row.desc || "",
      exits: {},
      parent: row.parent,
      mapId: row.mapId,
    });
    if (cur) {
      const prev = existingRoomFields(targetId, cur);
      for (const field of ["desc", "parent", "mapId", "name"] as const) {
        pushFill(fills, targetId, field, field === "desc" ? "场景描述" : field, prev[field], nextFields[field]);
      }
      proposed.push({ ...row, id: targetId });
    } else {
      proposed.push({ ...row, id: targetId });
      if (nextFields.desc) pushFill(fills, targetId, "desc", "场景描述", "", nextFields.desc);
    }
  }

  const emptyFills = fills.filter((f) => f.kind === "empty").length;
  const overwrites = fills.filter((f) => f.kind === "overwrite").length;
  return {
    module: "rooms",
    fills,
    duplicates,
    proposed,
    blockedNewRooms: [],
    summary: `拟补空字段 ${emptyFills} 处${overwrites ? `，需确认覆盖 ${overwrites} 处` : ""}${duplicates.length ? `，同名地点将复用已有条目 ${duplicates.length} 条` : ""}`,
  };
}

/** 功能注释：结局补全计划 */
export function planEndingAiMerge(
  existing: CustomEnding[],
  proposedRaw: Record<string, unknown>[],
  opts?: { focusId?: string },
): ModuleAiMergePlan {
  const fills: ModuleAiFieldFill[] = [];
  const duplicates: ModuleAiDuplicate[] = [];
  const byId = new Map(existing.map((e) => [e.id, e]));
  const byName = buildNameIndex(existing.map((e) => ({ id: e.id, name: e.title })));
  const proposed: CustomEnding[] = [];

  for (const raw of proposedRaw) {
    let row = endingRow(raw);
    if (opts?.focusId) row = { ...row, id: opts.focusId };
    const nameHit = normalizeEntityName(row.title) ? byName.get(normalizeEntityName(row.title)) : undefined;
    const idHit = byId.get(row.id);
    if (!opts?.focusId && !idHit && nameHit && nameHit !== row.id) {
      duplicates.push({
        proposedName: row.title,
        existingId: nameHit,
        existingName: byId.get(nameHit)?.title || nameHit,
        entityKind: "endings",
        proposedId: row.id,
      });
    }
    const targetId = opts?.focusId || idHit?.id || row.id;
    const cur = byId.get(targetId);
    const nextFields = existingEndingFields(row);
    if (cur) {
      const prev = existingEndingFields(cur);
      for (const field of ["title", "body", "badge"] as const) {
        pushFill(fills, targetId, field, field === "body" ? "概述" : field === "badge" ? "标签" : "标题", prev[field], nextFields[field]);
      }
      proposed.push({ ...cur, ...row, id: targetId, conds: cur.conds?.length ? cur.conds : row.conds });
    } else {
      proposed.push(row);
      for (const field of ["body", "badge"] as const) {
        if (!isBlank(nextFields[field])) pushFill(fills, targetId, field, field === "body" ? "概述" : "标签", "", nextFields[field]);
      }
    }
  }

  const emptyFills = fills.filter((f) => f.kind === "empty").length;
  const overwrites = fills.filter((f) => f.kind === "overwrite").length;
  return {
    module: "endings",
    fills,
    duplicates,
    proposed,
    blockedNewRooms: [],
    summary: `拟补空字段 ${emptyFills} 处${overwrites ? `，需确认覆盖 ${overwrites} 处` : ""}${duplicates.length ? `，疑似重复 ${duplicates.length} 条` : ""}`,
  };
}

/**
 * 功能注释：按作者决定应用势力合并——空字段默认写入；overwrite 须显式 true；duplicate 默认 reuse。
 */
export function applyFactionAiMerge(
  existing: StartFaction[],
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
): StartFaction[] {
  const proposed = (plan.proposed as StartFaction[]) || [];
  const byId = new Map(existing.map((f) => [f.id, { ...f }]));

  for (const row of proposed) {
    const dup = plan.duplicates.find((d) => d.existingId === row.id);
    // 功能注释：作者选「仍要新建」时用 AI 原 id 追加，不改已有条目
    if (dup && (decisions.duplicates[dup.proposedId] || "reuse") === "create") {
      byId.set(dup.proposedId, { ...row, id: dup.proposedId });
      continue;
    }
    const cur = byId.get(row.id);
    if (!cur) {
      byId.set(row.id, row);
      continue;
    }
    byId.set(row.id, mergeFactionFields(cur, row, plan, decisions, row.id));
  }
  // 功能注释：保持原顺序，新势力追加在末尾
  const out: StartFaction[] = [];
  const seen = new Set<string>();
  for (const f of existing) {
    const next = byId.get(f.id);
    if (next) {
      out.push(next);
      seen.add(f.id);
    }
  }
  for (const [id, f] of byId) {
    if (!seen.has(id)) out.push(f);
  }
  return out;
}

function mergeFactionFields(
  cur: StartFaction,
  row: StartFaction,
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
  entityId: string,
): StartFaction {
  const next = { ...cur };
  const allow = (field: string, incoming: unknown, prev: unknown) => {
    if (isBlank(incoming)) return false;
    if (isBlank(prev)) return true;
    const fill = plan.fills.find((f) => f.entityId === entityId && f.field === field && f.kind === "overwrite");
    if (!fill) return false;
    return !!decisions.overwrite[FIELD_KEY(entityId, field)];
  };
  if (allow("name", row.name, cur.name)) next.name = row.name;
  if (allow("desc", row.desc, cur.desc)) next.desc = row.desc;
  if (allow("tags", row.tags, cur.tags)) next.tags = row.tags;
  if (allow("rooms", row.rooms, cur.rooms)) next.rooms = row.rooms;
  // 功能注释：空字段无条件写入
  if (isBlank(cur.desc) && !isBlank(row.desc)) next.desc = row.desc;
  if (isBlank(cur.tags) && !isBlank(row.tags)) next.tags = row.tags;
  if (isBlank(cur.rooms) && !isBlank(row.rooms)) next.rooms = row.rooms;
  if (isBlank(cur.name) && !isBlank(row.name)) next.name = row.name;
  return next;
}

/** 功能注释：应用人物合并 */
export function applyNpcAiMerge(
  existing: PersonContent[],
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
  fallbackHome = "",
): PersonContent[] {
  const proposed = plan.proposed as (Partial<PersonContent> & { id: string; name: string })[];
  const skipCreate = new Set(
    plan.duplicates
      .filter((d) => (decisions.duplicates[d.proposedId] || "reuse") === "reuse")
      .map((d) => d.proposedId),
  );
  const byId = new Map(existing.map((n) => [n.id, { ...n }]));

  for (const row of proposed) {
    let targetId = row.id;
    if (skipCreate.has(row.id) && !byId.has(row.id)) {
      const dup = plan.duplicates.find((d) => d.proposedId === row.id);
      if (!dup) continue;
      targetId = dup.existingId;
    }
    const cur = byId.get(targetId);
    if (!cur) {
      if (skipCreate.has(row.id)) continue;
      byId.set(targetId, coerceNpcForEditor({ ...row, id: targetId }, fallbackHome));
      continue;
    }
    const next: PersonContent = { ...cur };
    const tryStr = (field: "name" | "role" | "gender" | "bio" | "home" | "factionId" | "relation", incoming: string | undefined) => {
      if (isBlank(incoming)) return;
      const prev = next[field];
      if (isBlank(prev)) {
        next[field] = incoming as never;
        return;
      }
      if (decisions.overwrite[FIELD_KEY(targetId, field)]) next[field] = incoming as never;
    };
    tryStr("name", row.name);
    tryStr("role", row.role);
    tryStr("gender", row.gender);
    tryStr("bio", row.bio);
    tryStr("home", row.home);
    tryStr("factionId", row.factionId);
    tryStr("relation", row.relation);
    if (typeof row.age === "number" && Number.isFinite(row.age)) {
      if (typeof cur.age !== "number") next.age = row.age;
      else if (decisions.overwrite[FIELD_KEY(targetId, "age")]) next.age = row.age;
    }
    if (row.tags?.length) {
      if (!cur.tags?.length) next.tags = row.tags;
      else if (decisions.overwrite[FIELD_KEY(targetId, "tags")]) next.tags = row.tags;
    }
    byId.set(targetId, next);
  }

  const out: PersonContent[] = [];
  const seen = new Set<string>();
  for (const n of existing) {
    const next = byId.get(n.id);
    if (next) {
      out.push(next);
      seen.add(n.id);
    }
  }
  for (const [id, n] of byId) {
    if (!seen.has(id)) out.push(n);
  }
  return out;
}

/**
 * 功能注释：应用地点合并——同名 duplicates 默认 reuse，保证地点列表不出现重复皇觉寺。
 */
export function applyRoomAiMerge(
  existing: Record<string, RoomContent>,
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
): Record<string, RoomContent> {
  const proposed = plan.proposed as { id: string; name: string; desc?: string; parent?: string; mapId?: string }[];
  const out: Record<string, RoomContent> = { ...existing };
  // 功能注释：地点同名强制复用，忽略 create 决定，避免验收失败
  const forceReuse = new Map(plan.duplicates.map((d) => [d.proposedId, d.existingId]));

  for (const row of proposed) {
    const targetId = forceReuse.get(row.id) || row.id;
    const cur = out[targetId];
    if (!cur) {
      // 功能注释：全新地点才新增；若决策要求 reuse 且无 existing，则跳过
      if (forceReuse.has(row.id)) continue;
      out[targetId] = {
        name: row.name || targetId,
        desc: row.desc || "",
        exits: {},
        ...(row.parent ? { parent: row.parent } : {}),
        ...(row.mapId ? { mapId: row.mapId } : {}),
      } as RoomContent;
      continue;
    }
    const next = { ...cur };
    const tryField = (field: "name" | "desc" | "parent" | "mapId", incoming: string | undefined) => {
      if (isBlank(incoming)) return;
      const prev = field === "name" ? cur.name : (cur as Record<string, unknown>)[field];
      if (isBlank(prev)) {
        if (field === "name") next.name = incoming!;
        else (next as Record<string, unknown>)[field] = incoming;
        return;
      }
      if (decisions.overwrite[FIELD_KEY(targetId, field)]) {
        if (field === "name") next.name = incoming!;
        else (next as Record<string, unknown>)[field] = incoming;
      }
    };
    tryField("name", row.name);
    tryField("desc", row.desc);
    tryField("parent", row.parent);
    tryField("mapId", row.mapId);
    out[targetId] = next;
  }
  return out;
}

/** 功能注释：应用结局合并 */
export function applyEndingAiMerge(
  existing: CustomEnding[],
  plan: ModuleAiMergePlan,
  decisions: ModuleAiMergeDecisions,
): CustomEnding[] {
  const proposed = plan.proposed as CustomEnding[];
  const skipCreate = new Set(
    plan.duplicates
      .filter((d) => (decisions.duplicates[d.proposedId] || "reuse") === "reuse")
      .map((d) => d.proposedId),
  );
  const byId = new Map(existing.map((e) => [e.id, { ...e }]));

  for (const row of proposed) {
    let targetId = row.id;
    if (skipCreate.has(row.id) && !byId.has(row.id)) {
      const dup = plan.duplicates.find((d) => d.proposedId === row.id);
      if (!dup) continue;
      targetId = dup.existingId;
    }
    const cur = byId.get(targetId);
    if (!cur) {
      if (skipCreate.has(row.id)) continue;
      byId.set(targetId, row);
      continue;
    }
    const next = { ...cur };
    const tryField = (field: "title" | "body" | "badge", incoming: string | undefined) => {
      const value = asTrimmedString(incoming);
      if (!value) return;
      const prev = cur[field];
      if (isBlank(prev)) {
        next[field] = value;
        return;
      }
      if (decisions.overwrite[FIELD_KEY(targetId, field)]) next[field] = value;
    };
    tryField("title", row.title);
    tryField("body", row.body);
    tryField("badge", row.badge);
    byId.set(targetId, next);
  }

  const out: CustomEnding[] = [];
  const seen = new Set<string>();
  for (const e of existing) {
    const next = byId.get(e.id);
    if (next) {
      out.push(next);
      seen.add(e.id);
    }
  }
  for (const [id, e] of byId) {
    if (!seen.has(id)) out.push(e);
  }
  return out;
}

/** 功能注释：默认决策——空字段全收；覆盖全拒；重复全 reuse（地点同名也 reuse） */
export function defaultModuleAiDecisions(plan: ModuleAiMergePlan): ModuleAiMergeDecisions {
  const overwrite: Record<string, boolean> = {};
  for (const f of plan.fills) {
    if (f.kind === "overwrite") overwrite[FIELD_KEY(f.entityId, f.field)] = false;
  }
  const duplicates: Record<string, "reuse" | "create"> = {};
  for (const d of plan.duplicates) duplicates[d.proposedId] = "reuse";
  return { overwrite, duplicates };
}

export function fieldDecisionKey(entityId: string, field: string): string {
  return FIELD_KEY(entityId, field);
}

/** 功能注释：把未知值收成对象数组，供提取结果直接喂 plan* */
function asObjectRows(raw: unknown): Record<string, unknown>[] {
  if (Array.isArray(raw)) {
    return raw.filter((x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x));
  }
  if (raw && typeof raw === "object") {
    return Object.entries(raw as Record<string, unknown>).map(([id, row]) => {
      const r = row && typeof row === "object" && !Array.isArray(row) ? (row as Record<string, unknown>) : {};
      return { id, ...r };
    });
  }
  return [];
}

/**
 * 功能注释：解析提取接口的多模块 JSON，分别产出各模块 merge plan（供预览确认）。
 */
export function planExtractFromSettings(
  rawText: string,
  content: {
    factions: StartFaction[];
    npcs: PersonContent[];
    rooms: Record<string, RoomContent>;
    endings: CustomEnding[];
  },
  modules: ModuleAiKind[],
): Partial<Record<ModuleAiKind, ModuleAiMergePlan>> {
  let obj: Record<string, unknown> = {};
  try {
    const parsed = parseJsonLoose(rawText);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) obj = parsed as Record<string, unknown>;
  } catch {
    obj = {};
  }
  const roomRefs = Object.entries(content.rooms).map(([id, r]) => ({ id, name: r.name || id }));
  const facRefs = content.factions.map((f) => ({ id: f.id, name: f.name }));
  const out: Partial<Record<ModuleAiKind, ModuleAiMergePlan>> = {};
  if (modules.includes("factions")) {
    out.factions = planFactionAiMerge(content.factions, asObjectRows(obj.factions), roomRefs);
  }
  if (modules.includes("npcs")) {
    out.npcs = planNpcAiMerge(content.npcs, asObjectRows(obj.npcs), roomRefs, facRefs);
  }
  if (modules.includes("rooms")) {
    out.rooms = planRoomAiMerge(content.rooms, asObjectRows(obj.rooms));
  }
  if (modules.includes("endings")) {
    out.endings = planEndingAiMerge(content.endings, asObjectRows(obj.endings));
  }
  return out;
}

/** 功能注释：新建人物缺省字段，避免缺 kind/home/requires 导致保存校验失败 */
export function coerceNpcForEditor(
  row: Partial<PersonContent> & { id: string; name: string },
  fallbackHome = "",
): PersonContent {
  return {
    id: row.id,
    name: row.name || "未命名",
    role: row.role || "",
    kind: row.kind === "roam" ? "roam" : "staff",
    home: row.home || fallbackHome,
    roam: Array.isArray(row.roam) ? row.roam : [],
    bio: row.bio || "",
    requires: Array.isArray(row.requires) ? row.requires : [],
    gender: row.gender,
    age: row.age,
    tags: row.tags,
    factionId: row.factionId,
    relation: row.relation,
  };
}
