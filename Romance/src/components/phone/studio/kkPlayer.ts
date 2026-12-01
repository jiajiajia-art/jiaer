/**
 * Player phone apps with kkapp@1 (same runtime as creator apps).
 * Local draft -> chat generate -> list in store -> install to home.
 */
import { loadGlobal, saveGlobal } from "../../../lib/saveScope";
import { useSyncExternalStore } from "react";
import {
  KKAPP_TYPES,
  kkAppPromptSpec,
  kkAppStarter,
  mergeKkAppPatch,
  normalizeKkApp,
  validateKkApp,
  type KkAppSpec,
  type KkAppType,
} from "../../../mods/kkmod/phoneApp";

export type PlayerKkStatus = "draft" | "listed" | "delisted";
export type PlayerKkTurn = { role: "user" | "assistant"; text: string };
export type PlayerKkApp = {
  id: string;
  name: string;
  summary: string;
  category: string;
  type: KkAppType;
  icon: string;
  color: string;
  spec: KkAppSpec;
  status: PlayerKkStatus;
  turns: PlayerKkTurn[];
  developer: string;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
};

const KEY = "star2005.phone.kkplayer.v1";
let cache: PlayerKkApp[] | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const read = (): PlayerKkApp[] => {
  if (cache) return cache;
  const v = loadGlobal<PlayerKkApp[]>(KEY, []);
  cache = Array.isArray(v) ? v : [];
  return cache;
};

export const isPlayerKkAppId = (id: string) => typeof id === "string" && id.startsWith("kkp-");
export const usePlayerKkApps = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, read);
export const savePlayerKkApps = (list: PlayerKkApp[]) => { cache = list; saveGlobal(KEY, list); emit(); };
export const patchPlayerKkApp = (id: string, p: Partial<PlayerKkApp> | ((a: PlayerKkApp) => Partial<PlayerKkApp>)) =>
  savePlayerKkApps(read().map((a) => (a.id === id ? { ...a, ...(typeof p === "function" ? p(a) : p), updatedAt: Date.now() } : a)));
export const removePlayerKkApp = (id: string) => savePlayerKkApps(read().filter((a) => a.id !== id));
export const getPlayerKkApp = (id: string) => read().find((a) => a.id === id);

const uid = () => `kkp-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function newPlayerKkApp(developer: string): PlayerKkApp {
  const now = Date.now();
  const name = "未命名应用";
  return {
    id: uid(),
    name,
    summary: "",
    category: "生活",
    type: "browse",
    icon: "",
    color: "#3fb68b",
    spec: kkAppStarter("browse", name),
    status: "draft",
    turns: [],
    developer: developer || "玩家",
    createdAt: now,
    updatedAt: now,
  };
}

const TOOL = "apply_kkapp_edit";
const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export const kkPlayerEditTools = () => [{
  name: TOOL,
  description: "Merge this turn into the current kkapp draft. Only changed fields; pages replace by id.",
  parameters: {
    type: "object",
    properties: {
      name: { type: "string" },
      summary: { type: "string" },
      category: { type: "string" },
      type: { type: "string", enum: [...KKAPP_TYPES] },
      color: { type: "string" },
      app: {
        type: "object",
        properties: {
          home: { type: "string" },
          theme: { type: "object" },
          removePages: { type: "array", items: { type: "string" } },
          pages: { type: "array", items: { type: "object" } },
        },
      },
    },
  },
}];

export function buildKkPlayerSystemPrompt(app: PlayerKkApp): string {
  return `你是小手机里的 kkapp 应用助手。帮玩家做一个能在游戏小手机里运行的应用，规范是 kkapp@1，由现有手机运行器解释。
${kkAppPromptSpec()}

当前草稿：${JSON.stringify({ name: app.name, summary: app.summary, category: app.category, type: app.type, color: app.color, spec: app.spec })}

回复规则：
1. 先用不超过 80 字中文说明本轮改了什么、还缺什么。不要在正文贴整份配置。
2. 有改动时调用 ${TOOL}：可传 name、summary、category、type、color，以及 app（home / theme / pages / removePages）。
3. 积木 kind 只能是 header、text、notice、stats、list、feed、chat、buttons、divider。按钮必须带 action；go 必须指向已有或本轮一起提交的页面。
4. 首次优先做出可操作首页；多页面时入口和目标页一起交。
若接口不支持工具：改输出一个 \`\`\`json 代码块，字段与工具参数相同。`;
}

export function buildKkPlayerRepairUser(issues: string[]): string {
  return `上一轮没有写入草稿：\n${issues.slice(0, 8).map((x) => `- ${x}`).join("\n")}\n请重新调用 ${TOOL}，把改动完整再交一次。`;
}

function extractJson(text: string): Record<string, unknown> | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced?.[1] || text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const v = JSON.parse(candidate.slice(start, end + 1));
    return isRec(v) ? v : null;
  } catch {
    try {
      const v = JSON.parse(candidate.slice(start, end + 1).replace(/,\s*([}\]])/g, "$1"));
      return isRec(v) ? v : null;
    } catch {
      return null;
    }
  }
}

function stripFence(text: string): string {
  return String(text || "").replace(/```(?:json)?\s*[\s\S]*?```/gi, "").trim();
}

type Patch = {
  name?: string;
  summary?: string;
  category?: string;
  type?: KkAppType;
  color?: string;
  app?: unknown;
};

function coercePatch(raw: Record<string, unknown>): Patch {
  const out: Patch = {};
  if (typeof raw.name === "string") out.name = raw.name.trim();
  if (typeof raw.summary === "string") out.summary = raw.summary.trim();
  if (typeof raw.category === "string") out.category = raw.category.trim();
  if (typeof raw.color === "string" && /^#[0-9a-f]{6}$/i.test(raw.color.trim())) out.color = raw.color.trim();
  if (typeof raw.type === "string" && (KKAPP_TYPES as readonly string[]).includes(raw.type)) out.type = raw.type as KkAppType;
  if (isRec(raw.app)) out.app = raw.app;
  else if (Array.isArray(raw.pages) || raw.home || raw.theme) out.app = raw;
  return out;
}

function applyPatch(app: PlayerKkApp, patch: Patch): { next: PlayerKkApp; issues: string[] } {
  const type = patch.type ?? app.type;
  const name = patch.name || app.name || "应用";
  let spec = app.spec;
  if (patch.app !== undefined) {
    const merged = mergeKkAppPatch({ ...app.spec, type }, patch.app);
    const issues = validateKkApp(merged);
    if (issues.length) return { next: app, issues };
    const norm = normalizeKkApp(merged, type);
    if (!norm) return { next: app, issues: ["合并后没有可运行页面"] };
    spec = norm;
  } else if (patch.type && patch.type !== app.type && !app.spec.pages.some((p) => p.blocks.length)) {
    spec = kkAppStarter(patch.type, name);
  }
  const color = patch.color || app.color;
  if (patch.color || (isRec(patch.app) && isRec((patch.app as Record<string, unknown>).theme))) {
    spec = { ...spec, theme: { ...spec.theme, accent: spec.theme?.accent || color } };
  }
  return {
    next: {
      ...app,
      name,
      summary: patch.summary ?? app.summary,
      category: patch.category ?? app.category,
      type,
      color,
      spec,
    },
    issues: [],
  };
}

export function judgeKkPlayerTurn(
  app: PlayerKkApp,
  turn: { text: string; calls?: { name: string; args: unknown }[] },
): { app: PlayerKkApp; applied: boolean; needsRepair: boolean; issues: string[]; displayText: string } {
  const spoken = stripFence(turn.text);
  const toolCalls = (turn.calls || []).filter((c) => c.name === TOOL);
  let patch: Patch | null = null;
  if (toolCalls.length) {
    const fold: Record<string, unknown> = {};
    for (const c of toolCalls) {
      if (!isRec(c.args)) {
        return { app, applied: false, needsRepair: true, issues: ["工具参数无效"], displayText: spoken || "这轮没有写入草稿。" };
      }
      Object.assign(fold, c.args);
      if (isRec(c.args.app) && isRec(fold.app)) fold.app = { ...(fold.app as object), ...(c.args.app as object) };
    }
    patch = coercePatch(fold);
  } else if (/```(?:json)?/i.test(turn.text)) {
    const j = extractJson(turn.text);
    if (!j) {
      return {
        app,
        applied: false,
        needsRepair: true,
        issues: ["JSON 不完整"],
        displayText: [spoken, "这轮没有写入草稿：JSON 不完整"].filter(Boolean).join("\n\n"),
      };
    }
    patch = coercePatch(j);
  }
  if (!patch || (!patch.name && !patch.summary && !patch.category && !patch.type && !patch.color && patch.app === undefined)) {
    return { app, applied: false, needsRepair: false, issues: [], displayText: spoken };
  }
  const { next, issues } = applyPatch(app, patch);
  if (issues.length) {
    return {
      app,
      applied: false,
      needsRepair: true,
      issues,
      displayText: [spoken, `这轮没有写入草稿：${issues.slice(0, 4).join("；")}`].filter(Boolean).join("\n\n"),
    };
  }
  const changed = JSON.stringify({ n: app.name, s: app.summary, c: app.category, t: app.type, spec: app.spec })
    !== JSON.stringify({ n: next.name, s: next.summary, c: next.category, t: next.type, spec: next.spec });
  if (!changed) return { app, applied: false, needsRepair: false, issues: [], displayText: spoken || "配置与当前草稿相同。" };
  const bits = [
    next.name !== app.name ? `名称「${next.name}」` : "",
    next.spec.pages.length !== app.spec.pages.length ? `${next.spec.pages.length} 个页面` : "已更新页面",
  ].filter(Boolean);
  return {
    app: next,
    applied: true,
    needsRepair: false,
    issues: [],
    displayText: [spoken || "已写入草稿。", bits.join(" · ")].filter(Boolean).join("\n\n"),
  };
}

let pendingOpen: { id?: string } | null = null;
export function requestKkStudio(id?: string) {
  pendingOpen = { id };
  window.dispatchEvent(new CustomEvent("phone:open-app", { detail: "appstore" }));
  window.dispatchEvent(new Event("kkstudio:open"));
}
export const takeKkStudioRequest = () => {
  const r = pendingOpen;
  pendingOpen = null;
  return r;
};
