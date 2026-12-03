/**
 * 玩家自建小手机应用：本机草稿 / 审核 / 上架 / 装主屏。
 * 对话生成与检查一律走平台 phoneAppAiChat（与「新建手机应用」同一套），此处不另写工具与裁决。
 * 二次编辑可改工作区；商店与已装主屏仍读 published*，过审发布后才同步。
 */
import { getCurrentSaveId, loadGlobal, saveGlobal } from "../../../lib/saveScope";
import { useSyncExternalStore } from "react";
import { getWorld, getWorldId } from "../../../mods/registry";
import type { PresetKkSnapshot } from "../../../lib/phoneAppsConfig";
import type { PlanStageId, PlayerKkPlan } from "./kkPlan";
import { kkAppStarter, type KkAppSpec, type KkAppType } from "../../../mods/kkmod/phoneApp";
import type { CreatorAskChoices } from "../../../lib/creatorAssistantSpeech";
import {
  phoneAppSpecFromText,
  stringifyPhoneAppSpec,
  type PhoneAppFormDraft,
  type PhoneAppFormType,
} from "../../../../../src/lib/phoneAppAiChat";

/** 功能注释：草稿→审核→通过→上架；二次编辑后回到待审，商店仍用已发布快照 */
export type PlayerKkStatus = "draft" | "pending" | "reviewing" | "approved" | "rejected" | "listed" | "delisted";

/** 功能注释：一回合里已完成的可读步骤，对齐参考「小墨在执行」绿勾条 */
export type PlayerKkExecStep = {
  label: string;
  detail?: string;
};

export type PlayerKkTurn = {
  role: "user" | "assistant";
  text: string;
  choices?: CreatorAskChoices;
  /** 功能注释：本轮模型思维链 / 工具步骤（可选展示） */
  think?: string;
  /** 功能注释：本轮思考耗时（秒），对齐参考「思考了 Ns」 */
  thinkSecs?: number;
  /** 功能注释：本轮已执行步骤（探测 / 追问 / 改草稿等） */
  steps?: PlayerKkExecStep[];
  /** 功能注释：本轮未写入草稿 / 校验失败，对话里出「重试」 */
  failed?: boolean;
  /** 功能注释：这条提问属于引导规划的哪一步；玩家下一句回答写进 plan 对应字段 */
  stage?: PlanStageId;
  /** 功能注释：本轮已写入草稿，对话里给「预览已更新」入口 */
  applied?: boolean;
};
/** 功能注释：用量形态由制作人在首轮问答确认，不替人选默认 */
export type PlayerKkUsageMode = "unset" | "local" | "platform_ai" | "game_cost" | "both";

/** 功能注释：工坊能力清单随应用持久化，做 app / 最终校验都按这份来 */
export type PlayerKkCapProfile = {
  scope: "adaptive" | "script";
  usesAi: boolean;
  storyBridge: boolean;
  /** 功能注释：unset=还没问清；确认后参与生成提示与落地校验 */
  usageMode: PlayerKkUsageMode;
  confirmed: boolean;
};

/** 功能注释：记清是在哪一局、哪部作品里做的，列表与商店都展示 */
export type PlayerKkOrigin = {
  saveId: string;
  worldId?: string;
  worldName: string;
  playerName: string;
  madeAt: number;
};

export type PlayerKkReviewRecord = {
  at: number;
  ok: boolean;
  opinion: string;
  reasons: string[];
  suggestions: string[];
  scores?: Record<string, number>;
  by: "规则" | "AI 审核员";
  version: string;
};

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
  /** 功能注释：玩家确认的能力清单；生成链路与校验共用 */
  cap?: PlayerKkCapProfile;
  /** 功能注释：设计方向序号（工坊「换一个」写入）；缺省按 id 随机，防止应用长得一样 */
  design?: number;
  /** 功能注释：引导规划的答案（做什么 / 给谁用 / 核心功能 / 页面 / 数据），方案页与导出共用 */
  plan?: PlayerKkPlan;
  developer: string;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
  /** 功能注释：本局制作来源（作品名 / 存档 / 角色） */
  origin?: PlayerKkOrigin;
  version?: string;
  review?: { opinion: string; reasons: string[]; suggestions?: string[]; at: number };
  reviews?: PlayerKkReviewRecord[];
  reviewError?: string;
  reviewStartedAt?: number;
  /** 功能注释：已发布到商店的稳定快照；二次编辑改 spec，过审发布后才覆盖 */
  publishedSpec?: KkAppSpec;
  publishedName?: string;
  publishedSummary?: string;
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

/** 功能注释：开稿时记下当前作品与存档，避免列表里看不出是在哪局里做的 */
export function capturePlayerKkOrigin(playerName: string): PlayerKkOrigin {
  let worldName = "本局作品";
  let worldId: string | undefined;
  try {
    worldId = getWorldId();
    const w = getWorld();
    worldName = w.chain?.[0]?.name?.trim() || worldId || worldName;
  } catch { /* 封面等未激活世界时用兜底 */ }
  return {
    saveId: getCurrentSaveId() || "",
    worldId,
    worldName,
    playerName: playerName.trim() || "玩家",
    madeAt: Date.now(),
  };
}

export function newPlayerKkApp(developer: string, origin?: PlayerKkOrigin): PlayerKkApp {
  const now = Date.now();
  const name = "未命名应用";
  const from = origin ?? capturePlayerKkOrigin(developer);
  return {
    id: uid(),
    name,
    summary: "",
    category: "生活",
    type: "browse",
    icon: "",
    color: "#a8283c",
    spec: kkAppStarter("browse", name),
    status: "draft",
    turns: [],
    developer: developer || from.playerName || "玩家",
    origin: from,
    version: "1.0.0",
    createdAt: now,
    updatedAt: now,
  };
}

/** 功能注释：商店 / 主屏只读已发布快照；编辑中的改动要过审后才出现在外面 */
export function livePlayerKkName(a: PlayerKkApp): string {
  if (a.status === "listed" || a.publishedSpec) return (a.publishedName || a.name || "未命名应用");
  return a.name || "未命名应用";
}
export function livePlayerKkSpec(a: PlayerKkApp): KkAppSpec {
  if (a.publishedSpec && (a.status === "listed" || a.status === "pending" || a.status === "reviewing" || a.status === "rejected" || a.status === "approved")) {
    return a.publishedSpec;
  }
  return a.spec;
}
export function livePlayerKkSummary(a: PlayerKkApp): string {
  if (a.publishedSpec) return a.publishedSummary || a.summary || "";
  return a.summary || "";
}

/** 功能注释：适用范围——script=本游戏专属（可接本局字段）；adaptive=通用（禁止接任何游戏字段） */
export type PlayerKkScope = "script" | "adaptive";
export const playerKkScope = (a: Pick<PlayerKkApp, "cap">): PlayerKkScope => (a.cap?.scope === "adaptive" ? "adaptive" : "script");
export const PLAYER_KK_SCOPE_LABEL: Record<PlayerKkScope, string> = { script: "本游戏专属", adaptive: "通用" };

/** 功能注释：专属应用只在制作它的那部作品里推荐 / 可用；通用应用任意作品可用 */
export function playerKkFitsWorld(a: PlayerKkApp, worldId?: string): boolean {
  if (playerKkScope(a) === "adaptive") return true;
  const from = a.origin?.worldId;
  return !from || !worldId || from === worldId;
}

/** 功能注释：作者预装时打包的已发布快照 */
export function kkSnapshotOf(a: PlayerKkApp): PresetKkSnapshot {
  return {
    name: livePlayerKkName(a),
    summary: livePlayerKkSummary(a),
    icon: a.icon || undefined,
    color: a.color,
    category: a.category,
    spec: livePlayerKkSpec(a),
    scope: playerKkScope(a),
    worldId: a.origin?.worldId,
    worldName: a.origin?.worldName,
    developer: a.developer,
    version: a.version,
  };
}

/** 功能注释：作品随附的预装快照 → 只读 PlayerKkApp，供主屏 / 运行器在本机没有该稿时使用 */
export function playerKkFromSnapshot(id: string, kk: PresetKkSnapshot): PlayerKkApp {
  const spec = (kk.spec && typeof kk.spec === "object" ? kk.spec : kkAppStarter("browse", kk.name)) as KkAppSpec;
  return {
    id,
    name: kk.name || "未命名应用",
    summary: kk.summary || "",
    category: kk.category || "生活",
    type: (spec.type as KkAppType) || "browse",
    icon: kk.icon || "",
    color: kk.color || "#a8283c",
    spec,
    status: "listed",
    turns: [],
    cap: { scope: kk.scope, usesAi: false, storyBridge: false, usageMode: "unset", confirmed: true },
    developer: kk.developer || "作者",
    origin: kk.worldName ? { saveId: "", worldId: kk.worldId, worldName: kk.worldName, playerName: kk.developer || "作者", madeAt: 0 } : undefined,
    version: kk.version,
    publishedSpec: spec,
    publishedName: kk.name,
    publishedSummary: kk.summary,
    createdAt: 0,
    updatedAt: 0,
  };
}

/** 功能注释：已上架或已通过的应用被改内容后，冻结对外版本并回到待审 */
export function markPlayerKkNeedsReview(app: PlayerKkApp): Partial<PlayerKkApp> {
  if (app.status === "listed" || app.status === "approved") {
    return {
      status: "pending",
      publishedSpec: app.publishedSpec ?? app.spec,
      publishedName: app.publishedName ?? app.name,
      publishedSummary: app.publishedSummary ?? app.summary,
      review: undefined,
      reviewError: undefined,
    };
  }
  if (app.status === "reviewing") {
    return { status: "pending", reviewStartedAt: undefined, reviewError: "内容已改动，请重新提交审核。" };
  }
  if (app.status === "rejected" || app.status === "pending") {
    return { status: "draft" };
  }
  return {};
}

/** 功能注释：审核通过后点发布——写入商店快照并上架 */
export function publishPlayerKkApp(app: PlayerKkApp): Partial<PlayerKkApp> {
  const ver = bumpVersion(app.version || "1.0.0", !!app.publishedSpec);
  return {
    status: "listed",
    publishedAt: Date.now(),
    publishedSpec: app.spec,
    publishedName: app.name,
    publishedSummary: app.summary,
    version: ver,
    reviewError: undefined,
  };
}

function bumpVersion(v: string, hadPublish: boolean): string {
  if (!hadPublish) return v || "1.0.0";
  const m = String(v || "1.0.0").match(/^(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return "1.0.1";
  return `${m[1]}.${m[2]}.${Number(m[3]) + 1}`;
}

/** 功能注释：玩家稿 → 平台对话草稿，供 buildPhoneAppSystemPrompt / judgePhoneAppTurn */
export function playerKkToDraft(app: PlayerKkApp): PhoneAppFormDraft {
  return {
    name: app.name,
    summary: app.summary,
    category: app.category,
    type: app.type as PhoneAppFormType,
    contentText: stringifyPhoneAppSpec(app.spec),
  };
}

/** 功能注释：平台裁决后的草稿写回玩家稿；accent 同步到 color */
export function applyPhoneAppDraftToPlayerKk(app: PlayerKkApp, draft: PhoneAppFormDraft): Partial<PlayerKkApp> {
  const type = draft.type as KkAppType;
  const name = draft.name.trim() || app.name || "未命名应用";
  const spec = phoneAppSpecFromText(draft.contentText, draft.type, name);
  const accent = String(spec.theme?.accent || "").trim();
  return {
    name,
    summary: draft.summary,
    category: draft.category,
    type,
    color: /^#[0-9a-f]{6}$/i.test(accent) ? accent : app.color,
    spec,
  };
}

/**
 * 功能注释：在小手机应用商店内打开工坊（不改浏览器路由）。
 * create=true / 无 id → 新建并进对话/预览；有 id → 打开本机草稿。
 * 对话生成逻辑仍走 phoneAppAiChat，与创作「手机应用」同一套。
 */
export type KkStudioOpen = { id?: string; create?: boolean; /** 功能注释：SDK / 外部入口带进来的第一句需求，预填到输入框 */ prompt?: string };
let pendingOpen: KkStudioOpen | null = null;
export function requestKkStudio(idOrOpts?: string | KkStudioOpen) {
  pendingOpen = typeof idOrOpts === "string" ? { id: idOrOpts } : (idOrOpts ?? { create: true });
  window.dispatchEvent(new CustomEvent("phone:open-app", { detail: "appstore" }));
  window.dispatchEvent(new Event("kkstudio:open"));
}
export const takeKkStudioRequest = () => {
  const r = pendingOpen;
  pendingOpen = null;
  return r;
};
