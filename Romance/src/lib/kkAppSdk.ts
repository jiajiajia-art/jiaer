/**
 * Funloom 应用生成 SDK（Web / H5 游戏可调用）：
 * - 同页面：window.FunloomAppSDK.generate / install / openStudio / fields / list
 * - H5 iframe：postMessage {type:"funloom.app", action, requestId, payload} → 回 {type:"funloom.app:result", requestId, ok, data|error}
 * 生成走与工坊完全相同的提示词与校验（phoneAppAiChat），一次性直出、不追问；产物是 kkapp@1 配置，
 * install 只存为本机草稿（上架仍需审核），避免绕开审核直接进商店。
 * 跨域调用需玩家逐个来源确认，因为生成会消耗玩家自己的平台额度、读取本局字段。
 */
import { completeWithTools, isConfigured, type ChatMsg } from "./ai";
import { loadConfig } from "./store";
import {
  buildPhoneAppRepairUser,
  buildPhoneAppSystemPrompt,
  judgePhoneAppTurn,
  phoneAppSpecFromText,
  usageModeUsesAi,
  type PhoneAppUsageMode,
} from "../../../src/lib/phoneAppAiChat";
import { buildGameFieldsPromptLine, PHONE_APP_KNOWN_FIELD_LABELS } from "../../../src/lib/phoneAppCodeUpload";
import { kkAppStarter, type KkAppSpec } from "../mods/kkmod/phoneApp";
import { designPromptLine, phoneAppTools, worldFieldsFromGame } from "../components/phone/studio/kkGenShared";
import { planSummaryLine, type PlayerKkPlan } from "../components/phone/studio/kkPlan";
import {
  capturePlayerKkOrigin,
  newPlayerKkApp,
  requestKkStudio,
  savePlayerKkApps,
  getPlayerKkApp,
  type PlayerKkApp,
} from "../components/phone/studio/kkPlayer";
import { loadGlobal } from "./saveScope";

export const FUNLOOM_APP_SDK_VERSION = "1.0.0";

export type KkSdkScope = "script" | "adaptive";
export type KkSdkUsage = Exclude<PhoneAppUsageMode, "unset">;

export type KkSdkGenerateOptions = {
  /** 一句话需求（必填），如「做一个背包整理小工具」 */
  prompt: string;
  name?: string;
  audience?: string;
  features?: string[];
  pages?: string[];
  /** script=本游戏专属（可接本局字段）；adaptive=通用（禁止游戏字段）。默认 adaptive */
  scope?: KkSdkScope;
  /** 用量由调用方显式选择；默认 local（不调模型、不扣行动点） */
  usage?: KkSdkUsage;
  /** 专属应用要接的本局字段 id；缺省=本局全部已声明字段可用 */
  fields?: string[];
  /** 设计方向序号（0~9）；缺省按名称随机 */
  design?: number;
};

export type KkSdkGenerateResult = {
  name: string;
  summary: string;
  category: string;
  type: string;
  spec: KkAppSpec;
  scope: KkSdkScope;
  usage: KkSdkUsage;
  plan: PlayerKkPlan;
};

const toCalls = (calls: { name: string; args: unknown }[]) =>
  calls.map((c) => ({
    name: c.name,
    arguments: c.args && typeof c.args === "object" && !Array.isArray(c.args) ? (c.args as Record<string, unknown>) : undefined,
  }));

function usageLine(usage: KkSdkUsage, scope: KkSdkScope): string {
  const u = scope === "adaptive" && usage === "game_cost" ? "local" : scope === "adaptive" && usage === "both" ? "platform_ai" : usage;
  if (u === "local") return "【用量·纯本地】禁止 ai.prompt；必须有可结算主操作（once/cooldown/log 等）。";
  if (u === "platform_ai") return "【用量·平台积分】至少一个 text/list/feed 写 ai.prompt。";
  if (u === "game_cost") return "【用量·游戏代价】禁止 ai.prompt；关键按钮写 timeMin 和/或 apCost。";
  return "【用量·平台积分+游戏代价】既要 ai.prompt，关键按钮也要 timeMin/apCost。";
}

/** 功能注释：无界面一次性生成——与工坊同一套提示词与校验，不追问，失败抛出未通过项 */
export async function generateKkApp(opts: KkSdkGenerateOptions): Promise<KkSdkGenerateResult> {
  const prompt = String(opts?.prompt || "").trim();
  if (!prompt) throw new Error("prompt 不能为空");
  const cfg = loadConfig();
  if (!isConfigured(cfg)) throw new Error("玩家还没登录平台账号或配置 AI，无法生成");
  const scope: KkSdkScope = opts.scope === "script" ? "script" : "adaptive";
  const usage: KkSdkUsage = (["local", "platform_ai", "game_cost", "both"] as const).includes(opts.usage as KkSdkUsage)
    ? (opts.usage as KkSdkUsage)
    : "local";
  const adaptive = scope === "adaptive";
  const world = adaptive ? [] : worldFieldsFromGame();
  const picked = opts.fields?.length ? world.filter((f) => opts.fields!.includes(f.id)) : world;
  const promptFields = picked.map((f) => ({ id: f.id, label: f.label || PHONE_APP_KNOWN_FIELD_LABELS[f.id] || f.id }));
  const name = String(opts.name || "").trim() || "未命名应用";
  const draft = {
    name,
    summary: "",
    category: "工具",
    type: "browse" as const,
    contentText: JSON.stringify(kkAppStarter("browse", name)),
  };
  const plan: PlayerKkPlan = {
    goal: prompt,
    ...(opts.audience ? { audience: opts.audience } : {}),
    ...(opts.features?.length ? { features: opts.features.join("、") } : {}),
    ...(opts.pages?.length ? { pages: opts.pages.join("、") } : {}),
    skipped: true,
  };
  const seedId = `sdk-${typeof opts.design === "number" ? opts.design : name + prompt}`;
  const system = [
    buildPhoneAppSystemPrompt(draft, promptFields),
    adaptive ? "适用范围=通用：严禁接入任何游戏字段（stats.metric / effects / when / 数值占位），严禁 storyBridge / apCost / timeMin。" : buildGameFieldsPromptLine(promptFields.map((f) => f.id)),
    usageLine(usage, scope),
    designPromptLine({ id: seedId, design: typeof opts.design === "number" ? opts.design : undefined }),
    planSummaryLine(plan),
    "【SDK 直出】这是游戏通过 SDK 发起的一次性生成：禁止调用 ask_creator，必须直接调用改草稿工具一次写出完整可用的应用（正式 name、summary、theme 设计签名、页面与可结算主操作）。",
  ].filter(Boolean).join("\n\n");
  const messages: ChatMsg[] = [
    { role: "system", content: system },
    { role: "user", content: prompt },
  ];
  const judgeOpts = {
    cap: {
      scope,
      usesAi: usageModeUsesAi(usage),
      storyBridge: false,
      usageMode: adaptive ? (usage === "game_cost" ? "local" : usage === "both" ? "platform_ai" : usage) : usage,
    } as const,
    allowedMetrics: adaptive ? [] : world.map((f) => f.id),
  };
  const tools = phoneAppTools();
  let out = await completeWithTools(cfg, messages, tools, 120_000);
  let judged = judgePhoneAppTurn(draft, { text: out.text, toolCalls: toCalls(out.calls) }, judgeOpts);
  if (!judged.applied) {
    const issues = judged.issues.length ? judged.issues : ["没有写出页面：必须调用改草稿工具一次写完整应用"];
    out = await completeWithTools(cfg, [
      ...messages,
      { role: "assistant", content: out.text || "（修改未通过检查）" },
      { role: "user", content: buildPhoneAppRepairUser(issues) },
    ], tools, 120_000);
    judged = judgePhoneAppTurn(draft, { text: out.text, toolCalls: toCalls(out.calls) }, judgeOpts);
  }
  if (!judged.applied) throw new Error(`生成未通过检查：${judged.issues.slice(0, 3).join("；") || "模型没有写出页面"}`);
  const d = judged.draft;
  return {
    name: d.name,
    summary: d.summary,
    category: d.category,
    type: d.type,
    spec: phoneAppSpecFromText(d.contentText, d.type, d.name),
    scope,
    usage,
    plan,
  };
}

/** 功能注释：存成本机草稿（未上架）；也接受「方案页导出的 JSON」（含 app 字段） */
export function installKkApp(input: KkSdkGenerateResult | { name?: string; summary?: string; app?: unknown; spec?: unknown }): string {
  const raw = input as Record<string, unknown>;
  const spec = (raw.spec ?? raw.app) as KkAppSpec | undefined;
  if (!spec || typeof spec !== "object" || !Array.isArray((spec as KkAppSpec).pages)) throw new Error("缺少 kkapp 配置（spec 或 app）");
  const name = String(raw.name || "").trim() || "未命名应用";
  const scope: KkSdkScope = raw.scope === "script" ? "script" : "adaptive";
  const usage = (raw.usage as KkSdkUsage) || "local";
  const developer = "游戏 SDK";
  const base = newPlayerKkApp(developer, capturePlayerKkOrigin(developer));
  const accent = String(spec.theme?.accent || "");
  const app: PlayerKkApp = {
    ...base,
    name,
    summary: String(raw.summary || ""),
    category: String(raw.category || "工具"),
    type: (spec.type || "browse") as PlayerKkApp["type"],
    color: /^#[0-9a-f]{6}$/i.test(accent) ? accent : base.color,
    spec,
    cap: { scope, usesAi: usageModeUsesAi(usage), storyBridge: false, usageMode: usage, confirmed: true },
    plan: (raw.plan as PlayerKkPlan) || { goal: String(raw.summary || name), skipped: true },
    turns: [{ role: "assistant", text: `由游戏 SDK 生成「${name}」。可以继续在这里对话修改，改好后提交审核再上架。` }],
  };
  const list = loadGlobal<PlayerKkApp[]>("star2005.phone.kkplayer.v1", []);
  savePlayerKkApps([app, ...(Array.isArray(list) ? list : [])]);
  return app.id;
}

export function openKkStudio(opts?: { id?: string; prompt?: string }) {
  if (opts?.id && getPlayerKkApp(opts.id)) requestKkStudio({ id: opts.id });
  else requestKkStudio({ create: true, ...(opts?.prompt ? { prompt: String(opts.prompt).slice(0, 500) } : {}) });
}

export function listKkApps() {
  const list = loadGlobal<PlayerKkApp[]>("star2005.phone.kkplayer.v1", []);
  return (Array.isArray(list) ? list : []).map((a) => ({
    id: a.id, name: a.name, summary: a.summary, status: a.status, scope: a.cap?.scope === "adaptive" ? "adaptive" : "script",
  }));
}

export const gameFields = () => worldFieldsFromGame().map((f) => ({ id: f.id, label: f.label }));

export type FunloomAppSDK = {
  version: string;
  generate: typeof generateKkApp;
  install: typeof installKkApp;
  openStudio: typeof openKkStudio;
  list: typeof listKkApps;
  fields: typeof gameFields;
};

declare global {
  interface Window {
    FunloomAppSDK?: FunloomAppSDK;
  }
}

const ACTION_LABEL: Record<string, string> = {
  generate: "用对话生成能力做一个应用（会使用你的平台额度）",
  install: "把应用存进你的小手机工坊",
  openStudio: "打开应用工坊",
  fields: "读取本局游戏字段名",
  list: "查看你做过的应用列表",
};
const trustedOrigins = new Set<string>();

function allowOrigin(origin: string, action: string): boolean {
  if (origin === window.location.origin || trustedOrigins.has(origin)) return true;
  const ok = window.confirm(`「${origin || "未知来源"}」想要${ACTION_LABEL[action] || action}。允许这个来源在本次游玩中调用吗？`);
  if (ok) trustedOrigins.add(origin);
  return ok;
}

let installed = false;

/** 功能注释：挂全局 API + postMessage 桥；重复调用无副作用 */
export function installKkAppSdk() {
  if (installed || typeof window === "undefined") return;
  installed = true;
  const api: FunloomAppSDK = {
    version: FUNLOOM_APP_SDK_VERSION,
    generate: generateKkApp,
    install: installKkApp,
    openStudio: openKkStudio,
    list: listKkApps,
    fields: gameFields,
  };
  window.FunloomAppSDK = api;
  window.addEventListener("message", (e: MessageEvent) => {
    const d = e.data as { type?: string; action?: string; requestId?: string; payload?: unknown } | null;
    if (!d || d.type !== "funloom.app" || !d.action || !d.requestId) return;
    const src = e.source as Window | null;
    if (!src || typeof src.postMessage !== "function") return;
    const reply = (ok: boolean, data?: unknown, error?: string) =>
      src.postMessage({ type: "funloom.app:result", requestId: d.requestId, ok, ...(ok ? { data } : { error }) }, e.origin && e.origin !== "null" ? e.origin : "*");
    const fn = (api as unknown as Record<string, unknown>)[d.action];
    if (d.action === "version" || typeof fn !== "function") {
      if (d.action === "version") reply(true, FUNLOOM_APP_SDK_VERSION);
      else reply(false, undefined, `未知 action：${d.action}`);
      return;
    }
    if (!allowOrigin(e.origin, d.action)) { reply(false, undefined, "玩家拒绝了这次调用"); return; }
    void Promise.resolve()
      .then(() => (fn as (p: unknown) => unknown)(d.payload))
      .then((data) => reply(true, data ?? null))
      .catch((err: unknown) => reply(false, undefined, err instanceof Error ? err.message : String(err)));
  });
  window.dispatchEvent(new Event("funloom-app-sdk:ready"));
}
