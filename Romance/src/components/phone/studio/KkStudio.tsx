/**
 * 玩家 kkapp 工坊：对话 / 预览双页签；生成与检查复用平台 phoneAppAiChat（与「新建手机应用」同一套）。
 * 视觉跟设置页皮肤：纸底 / 墨色 / jade 强调（phone-os 锁色由 phoneStudioSkinVars 盖回）。
 * 入口在应用商店「今天」卡片；运行走 KkAppRenderer。
 */
import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { completeWithTools, fetchModels, isConfigured, type ChatMsg, type ToolCall } from "../../../lib/ai";
import { friendlyAIError } from "../../../lib/aiError";
import { hasPlatformPlayAuth } from "../../../lib/platformPlayAi";
import { phoneStudioSkinVars } from "../../../lib/skins";
import { loadConfig, saveConfig } from "../../../lib/store";
import { useGame } from "../../../store/gameCtx";
import AiRoutePicker from "../../AiRoutePicker";
import {
  kkSandboxApply,
  kkSandboxCond,
  kkSandboxInit,
  kkSandboxRead,
  collectKkAppMetrics,
  type KkSandbox,
} from "../../../mods/kkmod/phoneApp";
import {
  buildPhoneAppRepairUser,
  buildPhoneAppSystemPrompt,
  firstAskCoversUsage,
  inferStoryBridgeFromCreatorAnswer,
  inferUsageModeFromCreatorAnswer,
  isPhoneAppDraftSparse,
  judgePhoneAppTurn,
  usageModeNeedsGameCost,
  usageModeUsesAi,
  type PhoneAppUsageMode,
} from "../../../../../src/lib/phoneAppAiChat";
import { ASK_CREATOR_TOOL_NAME, type CreatorAskChoices } from "../../../lib/creatorAssistantSpeech";
import {
  buildGameFieldsPromptLine,
  normalizeGameFieldId,
  PHONE_APP_KNOWN_FIELD_LABELS,
  type WorldGameField,
} from "../../../../../src/lib/phoneAppCodeUpload";
import { IconCheck, IconPencil, IconSend } from "../../../lib/icons";
import { getWorldId } from "../../../mods/registry";
import { KkAppView, type KkAppRuntime } from "../KkAppRenderer";
import {
  applyPhoneAppDraftToPlayerKk,
  capturePlayerKkOrigin,
  livePlayerKkName,
  livePlayerKkSpec,
  livePlayerKkSummary,
  markPlayerKkNeedsReview,
  newPlayerKkApp,
  patchPlayerKkApp,
  playerKkToDraft,
  playerKkFitsWorld,
  playerKkScope,
  PLAYER_KK_SCOPE_LABEL,
  publishPlayerKkApp,
  removePlayerKkApp,
  savePlayerKkApps,
  usePlayerKkApps,
  type KkStudioOpen,
  type PlayerKkApp,
  type PlayerKkExecStep,
  type PlayerKkScope,
} from "./kkPlayer";
import {
  nextPlanStage,
  planAskLine,
  planStageIndex,
  planStageLabel,
  planSummaryLine,
  PLAN_STAGES,
  type PlanStageId,
  type PlayerKkPlan,
} from "./kkPlan";
import KkPlanPane from "./KkPlanPane";
import { KK_REVIEW_STEPS, recoverStaleKkReviews, startKkReview, useKkReviewProgress } from "./kkReview";
import {
  DESIGN_DIRECTIONS,
  designDirectionFor,
  designIndexFor,
  designPromptLine,
  phoneAppTools,
  starterIdeasFor,
  worldFieldsFromGame,
} from "./kkGenShared";

export type { KkStudioOpen };


/** 功能注释：跟设置皮肤 CSS token；壳上 phoneStudioSkinVars 盖过 phone-os 的 iOS 锁色 */
const ACCENT = "var(--jade)";
const BG = "var(--paper)";
const LINE = "var(--line)";
const INK = "var(--ink)";
const INK_SOFT = "var(--ink-soft)";
const CARD = "var(--paper-2)";

function useStudioSkinStyle(): CSSProperties {
  const { look } = useGame();
  return useMemo(
    () => ({ ...phoneStudioSkinVars(), background: BG, color: INK }),
    // 功能注释：皮肤 / 强调色一切，重新从 html 抄 token
    [look.skin, look.accent],
  );
}

/** 功能注释：当前激活作品 id；商店按它过滤别的作品的专属应用 */
export function useCurrentWorldId(): string | undefined {
  const { game } = useGame();
  return useMemo(() => {
    try {
      return getWorldId();
    } catch {
      return undefined;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 换存档 / 换作品时重读
  }, [game?.id]);
}

/** 功能注释：工具名只给玩家看中文步骤，不暴露 apply_phone_app_edit 等 API 名 */
const TOOL_THINK_LABEL: Record<string, string> = {
  apply_phone_app_edit: "改写应用草稿和页面",
  ask_creator: "整理选项，向你确认关键选择",
};

function thinkFromCalls(calls: ToolCall[]): string {
  if (!calls.length) return "";
  const lines = calls.map((c, i) => `${i + 1}. ${TOOL_THINK_LABEL[c.name] || "处理你的需求"}`);
  return `我准备这样做：\n${lines.join("\n")}`;
}

/** 功能注释：少数模型把思维写进 <think> 标签正文，提取后给 ThinkPanel，不进气泡 */
function extractEmbeddedThink(text: string): string {
  const parts: string[] = [];
  const re = /<(think(?:ing)?|reasoning)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(String(text || "")))) {
    const t = String(m[2] || "").trim();
    if (t) parts.push(t);
  }
  return parts.join("\n\n").trim();
}

function mergeThink(reasoning?: string, calls?: ToolCall[], content?: string): string {
  const thought = String(reasoning || "").trim() || extractEmbeddedThink(content || "");
  const steps = thinkFromCalls(calls ?? []);
  // 功能注释：只拼模型推理 + 中文工具步骤；「做软件思维」清单给模型用，不塞进思考区给玩家看
  return [thought, steps].filter(Boolean).join("\n\n").trim();
}

const FIX_CHIPS = [
  { id: "empty", label: "没画面", prompt: "页面太空了，请补上更完整的列表、卡片、说明和按钮，让首页一眼能看懂用途。" },
  { id: "layout", label: "布局乱", prompt: "布局有点乱，请整理信息层级、间距和对齐，让页面更干净好扫。" },
  { id: "tap", label: "点不动", prompt: "按钮点了没反应，请给 buttons 配上可用的 actions，并保证能在预览里点通。" },
  {
    id: "logic",
    label: "逻辑浅",
    prompt: "当前逻辑太浅：不要死列表+唯一冷却大按钮。请重做可玩闭环——首页加汇总/stats；列表至少一半条目带 action 或 go；主操作拆成至少两个可区分动作；各 tab 页补实质内容。",
  },
  {
    id: "mood",
    label: "换气质",
    prompt: "保留现有功能与页面结构，换一套完全不同的视觉气质：重选 theme.accent（禁止#0a84ff）、mood、font、corner，要和现在明显不同。",
  },
  {
    id: "layout2",
    label: "换版式",
    prompt: "保留内容和功能，换版式：把主要积木的 display 换成更贴合内容的另一种（如 rows→timeline/cards/numbered，stack→row/grid，tiles→big/bars，加一个 text quote 或 header hero/minimal），让首页一眼就和别的应用不一样。",
  },
  { id: "rule", label: "改规则", prompt: "按我说的调整交互规则、列表内容和跳转逻辑。" },
] as const;

/** 功能注释：成品后跟进建议，对齐参考「→ 加个…」chip；优先从回复里抽箭头行 */
const DEFAULT_FOLLOW_UPS = ["加一个能点进去的详情页", "首页换个更有记忆点的版式", "让主操作有两种玩法"] as const;

function extractFollowUps(text: string): string[] {
  const out: string[] = [];
  for (const line of String(text || "").split(/\n/)) {
    const m = line.trim().match(/^(?:→|->|›)\s*(.+)$/);
    const tip = m?.[1]?.trim();
    if (tip && !out.includes(tip)) out.push(tip);
  }
  return out.slice(0, 4);
}

/** 功能注释：能力清单——用量 / 融入剧情都在对话首轮问，禁止界面替人默认 */
type CapProfile = {
  scope: "adaptive" | "script";
  usesAi: boolean;
  storyBridge: boolean;
  usageMode: PhoneAppUsageMode;
  confirmed: boolean;
};

const DEFAULT_CAP: CapProfile = {
  scope: "script",
  usesAi: false,
  storyBridge: false,
  usageMode: "unset",
  confirmed: false,
};

function withUsageMode(cap: CapProfile, mode: PhoneAppUsageMode): CapProfile {
  if (mode === "unset") return { ...cap, usageMode: "unset", usesAi: false };
  return {
    ...cap,
    usageMode: mode,
    usesAi: usageModeUsesAi(mode),
  };
}

function usageModeLabel(mode: PhoneAppUsageMode): string {
  if (mode === "local") return "纯本地";
  if (mode === "platform_ai") return "平台积分";
  if (mode === "game_cost") return "游戏代价";
  if (mode === "both") return "平台积分+游戏代价";
  return "用量未确认";
}

/** 功能注释：通用应用不能扣游戏时间 / 行动点，把含游戏代价的用量收窄成可落地形态，避免校验互相打架 */
function effectiveUsage(mode: PhoneAppUsageMode, scope: PlayerKkScope): PhoneAppUsageMode {
  if (scope !== "adaptive") return mode;
  if (mode === "game_cost") return "local";
  if (mode === "both") return "platform_ai";
  return mode;
}

/** 功能注释：专属须问四种用量；通用只问纯本地 / 平台积分两种 */
function askCoversUsage(choices: CreatorAskChoices | undefined, scope: PlayerKkScope): boolean {
  if (scope !== "adaptive") return firstAskCoversUsage(choices);
  if (!choices?.options?.length) return false;
  const blob = [choices.question, ...choices.options].join("\n");
  return /纯本地|不调模型/.test(blob) && /平台积分|现写|ai\.prompt/.test(blob);
}

const usageOptsText = (scope: PlayerKkScope) =>
  scope === "adaptive" ? "纯本地 / 平台积分" : "纯本地 / 平台积分 / 游戏代价 / 平台积分+游戏代价";

/** 功能注释：生成中输入舱文案——梳理需求与落地搭建分开提示 */
function busyComposerCopy(stage: string): string {
  if (/梳理|需求/.test(String(stage || ""))) return "正在梳理需求…";
  return "正在生成页面…";
}

/** 功能注释：本轮没写入草稿（校验失败 / 空改动），对话里给重试 */
function isKkWriteFailTurn(t: { role: string; text?: string; failed?: boolean; choices?: unknown } | undefined): boolean {
  if (!t || t.role !== "assistant" || t.choices) return false;
  if (t.failed) return true;
  return /没有写入草稿|没有可应用的修改|修改未写入/.test(String(t.text || ""));
}

type ScriptInspect = {
  currencyLabel: string | null;
  fieldCount: number;
  fieldPreview: string;
};

/** 功能注释：对齐参考 wb_inspect——只读本局已声明字段，判断有没有货币类指标 */
function inspectScriptFeatures(fields: WorldGameField[]): ScriptInspect {
  const money = fields.find((f) => {
    if (f.id === "money") return true;
    return /钱|货币|金币|银两|两|豆|余额|资金/.test(f.label || "");
  });
  const labels = fields.map((f) => f.label || f.id.replace(/^c:/, "")).filter(Boolean);
  return {
    currencyLabel: money ? (money.label || "金钱") : null,
    fieldCount: fields.length,
    fieldPreview: labels.slice(0, 5).join(" / ") || "无",
  };
}

function capPromptLine(cap: CapProfile): string {
  const adaptive = cap.scope === "adaptive";
  const scope = adaptive
    ? "适用范围=通用：任何作品都能装。严禁接入任何游戏字段（stats.metric / effects / when / {money} 占位都不许写），严禁 storyBridge 与 apCost / timeMin；数据只用应用自身的列表、文案与 log。"
    : "适用范围=本游戏专属：可贴合当前人物/地点，可接入制作人勾选的本局字段，但禁止写死未声明的 stat key。";
  const mode = effectiveUsage(cap.usageMode, cap.scope);
  const usage = mode === "unset"
    ? `用量尚未确认：禁止落地页面，必须先问制作人（${usageOptsText(cap.scope)}）。`
    : `用量形态（制作人已确认）：${usageModeLabel(mode)}。`
      + (usageModeUsesAi(mode)
        ? "必须在 text/list/feed 上写 ai.prompt；刷新走平台扣积分。"
        : "禁止写 ai.prompt。")
      + (usageModeNeedsGameCost(mode)
        ? "关键按钮必须写 timeMin 和/或 apCost。"
        : "不要强行加 apCost（可保留短 log 耗时）。");
  const bridge = adaptive
    ? "通用应用禁止 storyBridge。"
    : cap.storyBridge
      ? "制作人要「融入剧情」：给按钮 action.storyBridge=true，并写非空 log。"
      : "制作人还没明确要「融入剧情」：默认不要加 storyBridge；若答句里选了要，再加并写非空 log。";
  return `【能力清单】\n- ${scope}\n- ${usage}\n- ${bridge}`;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result || ""));
    fr.onerror = () => reject(new Error("读图失败"));
    fr.readAsDataURL(file);
  });
}

export default function KkStudio({
  onClose,
  developer,
  initialId,
  startFresh = false,
  initialPrompt,
}: {
  onClose: () => void;
  developer: string;
  initialId?: string;
  /** 功能注释：SDK / 外部入口带进来的第一句需求，进对话时预填 */
  initialPrompt?: string;
  /** 功能注释：true 时在小手机内直接新建并进对话/预览，不跳路由 */
  startFresh?: boolean;
}) {
  const apps = usePlayerKkApps();
  const [curId, setCurId] = useState<string | null>(initialId ?? null);
  const bootRef = useRef(false);
  const sortedApps = useMemo(
    () => [...apps].sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)),
    [apps],
  );

  useEffect(() => {
    recoverStaleKkReviews(apps);
    // 功能注释：旧稿没有 origin 时补上本局记录，列表/商店才能看出是在哪做的
    const needOrigin = apps.filter((a) => !a.origin?.worldName);
    if (needOrigin.length) {
      const from = capturePlayerKkOrigin(developer);
      savePlayerKkApps(
        apps.map((a) => (a.origin?.worldName ? a : { ...a, origin: a.origin ?? from })),
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 进工坊时清一次卡住的审核中
  }, []);

  useEffect(() => {
    if (bootRef.current || initialId) return;
    // 功能注释：显式新建，或本机还没有任何稿时，才自动开空白稿
    if (!startFresh && apps.length > 0) return;
    bootRef.current = true;
    const a = newPlayerKkApp(developer, capturePlayerKkOrigin(developer));
    savePlayerKkApps([a, ...apps]);
    setCurId(a.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅首开一次
  }, [startFresh, initialId, developer]);

  const app = apps.find((a) => a.id === curId) ?? null;

  const create = () => {
    const a = newPlayerKkApp(developer, capturePlayerKkOrigin(developer));
    savePlayerKkApps([a, ...apps]);
    setCurId(a.id);
  };

  // 功能注释：编辑里返回先回「我的应用」；列表再返回才关工坊，草稿不会像消失
  const goBack = () => {
    if (curId) {
      setCurId(null);
      return;
    }
    onClose();
  };

  if (!app) {
    if ((startFresh || apps.length === 0) && !initialId && !bootRef.current) {
      return (
        <Shell title="做应用" status="准备中" onBack={onClose}>
          <p className="px-4 py-10 text-center text-[13px] text-ink-soft">准备草稿中…</p>
        </Shell>
      );
    }
    return (
      <Shell title="做应用" status="工坊" onBack={onClose}>
        <div className="space-y-3 p-4">
          <div className="rounded-[18px] border border-line bg-paper-2 p-4 shadow-[0_1px_4px_rgba(0,0,0,.04)]">
            <p className="text-[15px] font-bold text-ink">想做个什么应用？</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
              草稿会留在本机。点下面继续上次，或新建一份再对话生成。
            </p>
          </div>
          <button
            type="button"
            onClick={create}
            className="w-full rounded-full py-3 text-[15px] font-bold text-white"
            style={{ background: ACCENT }}
          >
            ＋ 新建应用
          </button>
          {sortedApps.length > 0 && <p className="pt-1 text-[13px] font-bold text-ink-soft">我的应用</p>}
          {sortedApps.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setCurId(a.id)}
              className="flex w-full items-center gap-3 rounded-2xl border border-line bg-paper-2 p-3 text-left shadow-[0_1px_4px_rgba(0,0,0,.04)]"
            >
              <AppGlyph a={a} size={46} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14.5px] text-ink">{a.name || "未命名应用"}</b>
                <span className="mt-0.5 block truncate text-[11.5px] text-ink-soft">
                  {statusLabel(a)}
                  {a.turns?.length ? ` · ${a.turns.length} 轮对话` : ""}
                  {a.version ? ` · v${a.version}` : ""}
                </span>
                <span className="mt-0.5 block truncate text-[11px] text-ink-soft/90">
                  {originLine(a)}
                </span>
                <span className="mt-0.5 block truncate text-[11px] tabular-nums text-ink-soft/85">
                  {a.updatedAt && a.createdAt && a.updatedAt !== a.createdAt
                    ? `创建 ${formatAppRecordTime(a.createdAt)} · 更新 ${formatAppRecordTime(a.updatedAt)}`
                    : `记录于 ${formatAppRecordTime(a.updatedAt || a.createdAt)}`}
                </span>
              </span>
            </button>
          ))}
        </div>
      </Shell>
    );
  }

  const submitReview = () => {
    const issues: string[] = [];
    if (!app.name.trim() || app.name === "未命名应用") issues.push("先起个名字");
    if (!app.spec.pages.length) issues.push("至少需要一个页面");
    if (issues.length) {
      window.alert(issues.join("；"));
      return;
    }
    // 功能注释：已上架过的二次提交，先冻住商店快照，外面仍读旧版直到发布
    const freeze =
      app.status === "listed" || app.publishedSpec
        ? {
            publishedSpec: app.publishedSpec ?? app.spec,
            publishedName: app.publishedName ?? app.name,
            publishedSummary: app.publishedSummary ?? app.summary,
          }
        : {};
    const next = { ...app, ...freeze, status: "pending" as const, reviewError: undefined };
    patchPlayerKkApp(app.id, {
      status: "pending",
      reviewError: undefined,
      ...freeze,
    });
    void startKkReview(next);
  };

  const publish = () => {
    if (app.status !== "approved" && app.status !== "listed") {
      window.alert("需要先通过审核，才能发布到应用商店。");
      return;
    }
    patchPlayerKkApp(app.id, { ...publishPlayerKkApp(app), status: "listed" });
    window.dispatchEvent(new CustomEvent("phone:user-app-listed", { detail: app.id }));
  };

  return (
    <Shell
      title={app.name || "未命名应用"}
      status={studioStatus(app)}
      onBack={goBack}
      onRename={(name) => {
        const next = name.trim() || "未命名应用";
        if (next === app.name) return;
        patchPlayerKkApp(app.id, { name: next, ...markPlayerKkNeedsReview(app) });
      }}
      menu={[
        ...(["draft", "rejected", "pending"].includes(app.status)
          ? [{ label: "提交审核", onClick: submitReview }]
          : []),
        ...(app.status === "approved"
          ? [{ label: "成交上架", onClick: publish }]
          : []),
        ...(app.status === "listed"
          ? [
              { label: "提交更新审核", onClick: submitReview },
              { label: "下架", onClick: () => patchPlayerKkApp(app.id, { status: "delisted" as const }) },
            ]
          : []),
        {
          label: "删除应用",
          danger: true,
          onClick: () => {
            if (!confirm(`删除「${app.name || "未命名应用"}」？`)) return;
            removePlayerKkApp(app.id);
            setCurId(null);
          },
        },
      ]}
    >
      <Editor app={app} onSubmitReview={submitReview} onPublish={publish} initialPrompt={initialPrompt} />
    </Shell>
  );
}

function statusLabel(a: PlayerKkApp) {
  if (a.status === "listed") return "已上架";
  if (a.status === "delisted") return "已下架";
  if (a.status === "reviewing") return "审核中";
  if (a.status === "approved") return "待发布";
  if (a.status === "rejected") return "已驳回";
  if (a.status === "pending") return "待审核";
  return "草稿";
}

export function originLine(a: PlayerKkApp): string {
  const o = a.origin;
  if (!o?.worldName) return "本局游戏内制作";
  const who = o.playerName ? ` · ${o.playerName}` : "";
  return `本局制作 · ${o.worldName}${who}`;
}

/** 功能注释：商店 / 工坊统一的适用范围徽标；专属写明作品名，避免玩家以为别处也能用 */
export function ScopeBadge({ a, withWorld = false }: { a: PlayerKkApp; withWorld?: boolean }) {
  const scope = playerKkScope(a);
  const exclusive = scope === "script";
  const world = a.origin?.worldName;
  return (
    <span
      className="inline-flex max-w-full shrink-0 items-center truncate rounded-[5px] px-1.5 py-[2px] text-[10px] font-bold leading-none"
      style={
        exclusive
          ? { background: "color-mix(in srgb, var(--coral, #e0603c) 14%, transparent)", color: "var(--coral, #c2502f)" }
          : { background: "rgba(10,132,255,.1)", color: "#0a6fd6" }
      }
    >
      {exclusive ? `本游戏专属${withWorld && world ? ` · ${world}` : ""}` : "通用"}
    </span>
  );
}

/** 功能注释：审核进度 / 驳回意见 / 发布入口，二次编辑后也走这里再审 */
function ReviewStatusCard({
  app,
  reviewStep,
  onSubmitReview,
  onPublish,
}: {
  app: PlayerKkApp;
  reviewStep?: number;
  onSubmitReview: () => void;
  onPublish: () => void;
}) {
  const origin = originLine(app);
  const stepLabel = typeof reviewStep === "number" ? KK_REVIEW_STEPS[reviewStep] : "";
  if (app.status === "draft" && !app.review && !app.publishedSpec) {
    const exclusive = playerKkScope(app) === "script";
    return (
      <div className="rounded-[1rem] border border-line bg-paper-2 px-3.5 py-2.5">
        <div className="flex items-center gap-1.5">
          <p className="text-[12px] font-bold text-ink">本局游戏内制作</p>
          <ScopeBadge a={app} />
        </div>
        <p className="mt-1 text-[11px] leading-snug text-ink-soft">
          {origin}。{exclusive ? "专属应用只在本作品里上架和使用。" : "通用应用可装进任何作品。"}做好后提交审核，通过才能上架；以后还能再改，改完要重新过审。
        </p>
      </div>
    );
  }
  return (
    <div
      className="rounded-[1rem] border px-3.5 py-2.5"
      style={{
        borderColor: `color-mix(in srgb, ${ACCENT} 22%, ${LINE})`,
        background: `color-mix(in srgb, ${ACCENT} 6%, ${CARD})`,
      }}
    >
      <div className="flex items-center gap-1.5">
        <p className="min-w-0 truncate text-[12px] font-bold text-ink">{statusLabel(app)} · {origin}</p>
        <ScopeBadge a={app} />
      </div>
      {app.status === "reviewing" ? (
        <p className="mt-1 text-[11.5px] text-ink-soft">
          {stepLabel ? `正在${stepLabel}…` : "审核员处理中…"}
        </p>
      ) : null}
      {app.reviewError ? <p className="mt-1 text-[11.5px] text-[#c66a00]">{app.reviewError}</p> : null}
      {app.review?.opinion ? (
        <p className="mt-1 text-[11.5px] leading-snug text-ink">
          {app.review.opinion}
          {app.review.reasons?.length ? `（${app.review.reasons.slice(0, 2).join("；")}）` : ""}
        </p>
      ) : null}
      {app.publishedSpec && app.status !== "listed" ? (
        <p className="mt-1 text-[11px] text-ink-soft">商店里仍是已发布版；这次改动过审并发布后才会替换。</p>
      ) : null}
      <div className="mt-2 flex flex-wrap gap-1.5">
        {["draft", "rejected", "pending"].includes(app.status) ? (
          <button type="button" onClick={onSubmitReview} className="rounded-full px-3 py-1.5 text-[12px] font-bold text-white" style={{ background: ACCENT }}>
            提交审核
          </button>
        ) : null}
        {app.status === "approved" ? (
          <button type="button" onClick={onPublish} className="rounded-full px-3 py-1.5 text-[12px] font-bold text-white" style={{ background: ACCENT }}>
            发布到应用商店
          </button>
        ) : null}
        {app.status === "listed" ? (
          <button type="button" onClick={onSubmitReview} className="rounded-full border border-line bg-paper px-3 py-1.5 text-[12px] font-bold text-ink">
            提交更新审核
          </button>
        ) : null}
      </div>
    </div>
  );
}

/** 功能注释：列表展示具体记录时间（今天/昨天 + 时分；跨年带年份） */
function formatAppRecordTime(ts: number): string {
  if (!ts) return "—";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "—";
  const pad = (n: number) => String(n).padStart(2, "0");
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return `今天 ${hm}`;
  const yday = new Date(now);
  yday.setDate(now.getDate() - 1);
  if (sameDay(d, yday)) return `昨天 ${hm}`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${hm}`;
}

function studioStatus(a: PlayerKkApp) {
  if (a.status === "listed") return "已上架";
  if (a.status === "delisted") return "已下架";
  if (a.status === "reviewing") return "审核中";
  if (a.status === "approved") return "待发布";
  if (a.status === "rejected") return "已驳回";
  if (a.status === "pending") return "待审核";
  // 功能注释：起步模板再多块也算构思中；真正写入后才「制作中」
  if (isPhoneAppDraftSparse(playerKkToDraft(a))) return "构思中";
  return "制作中";
}

type MenuItem = { label: string; onClick: () => void; danger?: boolean };

function Shell({
  title,
  status,
  children,
  onBack,
  onRename,
  menu,
}: {
  title: string;
  status?: string;
  children: ReactNode;
  onBack: () => void;
  onRename?: (name: string) => void;
  menu?: MenuItem[];
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(title);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => { setDraft(title); }, [title]);
  const skinStyle = useStudioSkinStyle();

  return (
    <div className="absolute inset-0 z-40 flex flex-col" style={skinStyle} data-kk-studio-shell="1">
      <header className="flex shrink-0 items-center gap-1 px-2.5 py-2.5">
        <button
          type="button"
          onClick={onBack}
          aria-label="返回"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-[17px] font-bold text-ink transition active:bg-black/[0.06]"
        >
          ←
        </button>
        <div className="min-w-0 flex-1">
          {editing && onRename ? (
            <input
              value={draft}
              autoFocus
              maxLength={80}
              placeholder="未命名应用"
              onChange={(e) => setDraft(e.target.value)}
              onBlur={() => { onRename(draft); setEditing(false); }}
              onKeyDown={(e) => {
                if (e.key === "Enter") { onRename(draft); setEditing(false); }
              }}
              className="w-full rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[15px] font-bold text-ink outline-none"
            />
          ) : (
            <button
              type="button"
              disabled={!onRename}
              onClick={() => onRename && setEditing(true)}
              className="inline-flex max-w-full items-center gap-1.5 truncate px-1 py-0.5 text-left"
            >
              <span className="truncate text-[15px] font-bold leading-tight text-ink">{title}</span>
              {onRename ? <span className="shrink-0 text-ink-soft/80" aria-hidden><IconPencil width={12} height={12} /></span> : null}
            </button>
          )}
        </div>
        {status ? (
          <span
            className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold leading-none"
            style={{ background: "color-mix(in srgb, var(--jade) 12%, transparent)", color: ACCENT }}
          >
            {status}
          </span>
        ) : null}
        {menu?.length ? (
          <div className="relative shrink-0">
            <button
              type="button"
              aria-label="更多"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              className="grid h-9 w-9 place-items-center rounded-full text-[18px] font-bold text-ink transition active:bg-black/[0.06]"
            >
              ⋯
            </button>
            {menuOpen ? (
              <div
                className="absolute right-0 top-[calc(100%+0.25rem)] z-20 flex min-w-[9.5rem] flex-col gap-0.5 rounded-[14px] border border-line bg-paper-2 p-1.5 shadow-[0_10px_28px_rgba(0,0,0,.12)]"
                role="menu"
              >
                {menu.map((m) => (
                  <button
                    key={m.label}
                    type="button"
                    role="menuitem"
                    onClick={() => { setMenuOpen(false); m.onClick(); }}
                    className={`rounded-lg px-3 py-2 text-left text-[13px] font-semibold ${m.danger ? "text-[#d33]" : "text-ink"} hover:bg-black/[0.04]`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        ) : null}
      </header>
      <div className="min-h-0 flex-1 overflow-hidden">{children}</div>
    </div>
  );
}

function Editor({
  app,
  onSubmitReview,
  onPublish,
  initialPrompt,
}: {
  app: PlayerKkApp;
  onSubmitReview: () => void;
  onPublish: () => void;
  initialPrompt?: string;
}) {
  const { cfg, setCfg, game } = useGame();
  const baseCfg = cfg ?? loadConfig();
  const platform = hasPlatformPlayAuth();
  const ai = isConfigured(baseCfg);
  const reviewStep = useKkReviewProgress(app.id);
  const [input, setInput] = useState(initialPrompt ?? "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  /** 功能注释：最近一次失败的用户原话，供「重试」原样重跑（不叠一条新气泡） */
  const [lastFailed, setLastFailed] = useState<string | null>(null);
  const [stage, setStage] = useState("");
  const [thinkLive, setThinkLive] = useState("");
  const [busySecs, setBusySecs] = useState(0);
  const [personalModels, setPersonalModels] = useState<string[]>([]);
  const [studioView, setStudioView] = useState<"chat" | "preview" | "plan">("chat");
  /** 功能注释：容器够宽（≥720px，如平板 / 桌面独立工坊）时对话与预览左右并排，否则用悬浮实时小窗 */
  const rootRef = useRef<HTMLDivElement>(null);
  const [wide, setWide] = useState(false);
  const [pipOpen, setPipOpen] = useState(true);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => setWide(e.contentRect.width >= 720));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const [refImage, setRefImage] = useState("");
  const [refBusy, setRefBusy] = useState(false);
  const [gameFields, setGameFields] = useState<string[]>([]);
  const [fieldInput, setFieldInput] = useState("");
  const [fieldsPanelOpen, setFieldsPanelOpen] = useState(false);
  const [askPicked, setAskPicked] = useState<string[]>([]);
  const [askCustom, setAskCustom] = useState("");
  const [cap, setCap] = useState<CapProfile>(() => {
    if (!app.cap) return DEFAULT_CAP;
    const mode: PhoneAppUsageMode = app.cap.usageMode
      ?? (app.cap.confirmed ? (app.cap.usesAi ? "platform_ai" : "local") : "unset");
    return {
      ...DEFAULT_CAP,
      ...app.cap,
      scope: playerKkScope(app),
      usageMode: mode,
      usesAi: mode === "unset" ? !!app.cap.usesAi : usageModeUsesAi(mode),
    };
  });
  const [execSteps, setExecSteps] = useState<PlayerKkExecStep[]>([]);
  const endRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef(false);
  const busyStartedAt = useRef(0);
  const turns = app.turns;

  useEffect(() => {
    if (app.cap) {
      // 功能注释：旧草稿没有 usageMode 时，按已确认的 usesAi 回填，避免误拦后续修改
      const mode: PhoneAppUsageMode = app.cap.usageMode
        ?? (app.cap.confirmed ? (app.cap.usesAi ? "platform_ai" : "local") : "unset");
      setCap((c) => ({
        ...c,
        ...app.cap!,
        scope: playerKkScope(app),
        usageMode: mode,
        usesAi: mode === "unset" ? !!app.cap!.usesAi : usageModeUsesAi(mode),
      }));
    }
  }, [app.id]);
  useEffect(() => {
    if (busy) setFieldsPanelOpen(false);
  }, [busy]);
  // 功能注释：持久化的失败回合回来后，把上一句用户需求挂回 lastFailed，重试钮才能点
  useEffect(() => {
    if (busy || lastFailed) return;
    const last = turns[turns.length - 1];
    const prev = turns[turns.length - 2];
    if (isKkWriteFailTurn(last) && prev?.role === "user" && prev.text.trim()) {
      setLastFailed(prev.text.trim());
    }
  }, [busy, lastFailed, turns]);
  const worldFields = useMemo(() => (game ? worldFieldsFromGame() : []), [game]);
  const scriptInspect = useMemo(() => inspectScriptFeatures(worldFields), [worldFields]);
  /** 功能注释：最新一轮多选追问；「发送所选」改到底部输入栏，不塞进气泡 */
  const activeAsk = useMemo(() => {
    if (busy || !turns.length) return undefined;
    const last = turns[turns.length - 1];
    if (last.role !== "assistant" || !last.choices?.options?.length) return undefined;
    return last.choices;
  }, [turns, busy]);
  const canSendPicked = !!(activeAsk?.multiSelect && askPicked.length);
  /** 功能注释：无结构化问答时，成品轮次露出 → 跟进 chip，对齐参考完成态 */
  const followUps = useMemo(() => {
    if (busy || activeAsk || !turns.length || isKkPreviewEmpty(app)) return [] as string[];
    const last = turns[turns.length - 1];
    if (last.role !== "assistant") return [];
    const fromText = extractFollowUps(last.text);
    if (fromText.length) return fromText;
    return [...DEFAULT_FOLLOW_UPS];
  }, [turns, busy, activeAsk, app]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [turns, busy, studioView, thinkLive, stage, busySecs, execSteps]);

  useEffect(() => {
    if (!busy) { setBusySecs(0); return; }
    busyStartedAt.current = Date.now();
    setBusySecs(0);
    const id = window.setInterval(() => {
      setBusySecs(Math.max(0, Math.round((Date.now() - busyStartedAt.current) / 1000)));
    }, 500);
    return () => window.clearInterval(id);
  }, [busy]);

  useEffect(() => {
    if (platform || !ai) return;
    let alive = true;
    void fetchModels(baseCfg).then((list) => { if (alive) setPersonalModels(list); }).catch(() => { if (alive) setPersonalModels([]); });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 只在进入工坊 / 切个人线路时拉一次
  }, [platform, ai, baseCfg.baseUrl, baseCfg.apiKey]);

  const pickPersonalModel = (model: string) => {
    const next = { ...baseCfg, model };
    saveConfig(next);
    setCfg?.(next);
  };

  const toggleField = (id: string) => {
    setGameFields((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  };

  const addField = () => {
    const id = normalizeGameFieldId(fieldInput);
    if (!id) return;
    setGameFields((list) => (list.includes(id) ? list : [...list, id]));
    setFieldInput("");
  };

  const onPickRef = async (file?: File | null) => {
    if (!file || !file.type.startsWith("image/")) return;
    setRefBusy(true);
    try {
      setRefImage(await readFileAsDataUrl(file));
    } catch {
      setErr("参考图读取失败");
    } finally {
      setRefBusy(false);
    }
  };

  const fieldLabel = (id: string) => {
    const hit = worldFields.find((f) => f.id === id);
    return hit?.label || PHONE_APP_KNOWN_FIELD_LABELS[id] || id.replace(/^c:/, "");
  };
  const fieldsChipPrompt = (() => {
    const ids = gameFields.length ? gameFields : [];
    if (!ids.length) {
      return "请先让我勾选本局要联通的字段，再把应用里的展示/按钮接到这些字段；禁止默认使用未声明指标。";
    }
    const named = ids.map((id) => `${fieldLabel(id)}(${id})`).join("、");
    return `请把应用里合适的数值展示、列表项和按钮联通到我勾选的本局字段：${named}。stats 用对应 metric；按钮用 effects 改这些 metric，并加 when；未勾选的指标（含金钱/压力）禁止使用。`;
  })();

  const applySelectedFields = () => {
    if (!gameFields.length) {
      setErr(worldFields.length ? "先点选要联通的本局字段，再接入。" : "本局还没有可联通字段，可先手动补充字段名。");
      return;
    }
    setFieldsPanelOpen(false);
    setErr("");
    requestSend(fieldsChipPrompt);
  };

  const persistCap = (next: CapProfile) => {
    setCap(next);
    patchPlayerKkApp(app.id, {
      cap: {
        scope: next.scope,
        usesAi: next.usesAi,
        storyBridge: next.storyBridge,
        usageMode: next.usageMode,
        confirmed: next.confirmed,
      },
    });
  };

  const adaptive = cap.scope === "adaptive";
  /** 功能注释：草稿里实际引用的游戏字段，用于步骤条判断「已接入」与切通用时的提醒 */
  const usedMetrics = useMemo(() => {
    try {
      return collectKkAppMetrics(app.spec);
    } catch {
      return [] as string[];
    }
  }, [app.spec]);

  /** 功能注释：切换适用范围；专属→通用时若草稿已接字段，让助手先剥离再继续 */
  const switchScope = (next: PlayerKkScope) => {
    if (next === cap.scope || busy) return;
    if (next === "adaptive" && usedMetrics.length) {
      const ok = window.confirm(
        `切到「通用」后不能再接游戏字段。草稿里已经接了 ${usedMetrics.length} 个字段，要让助手把它们改成纯本地内容吗？`,
      );
      if (!ok) return;
    }
    const nextCap: CapProfile = {
      ...cap,
      scope: next,
      storyBridge: next === "adaptive" ? false : cap.storyBridge,
    };
    persistCap(nextCap);
    patchPlayerKkApp(app.id, markPlayerKkNeedsReview(app));
    if (next === "adaptive") {
      setGameFields([]);
      setFieldsPanelOpen(false);
      if (usedMetrics.length) {
        void send(
          "适用范围改为「通用」：移除所有游戏字段（stats.metric / effects / when / 数值占位）和 storyBridge、apCost、timeMin，改成应用自身的列表、文案与 log，保留原有功能结构。",
          nextCap,
        );
      }
    }
  };

  /** 功能注释：SDK 能力——每个能力既改能力清单，又发一句明确指令让助手落地 */
  const connectAi = () => {
    const mode: PhoneAppUsageMode =
      !adaptive && (cap.usageMode === "game_cost" || cap.usageMode === "both") ? "both" : "platform_ai";
    const next = withUsageMode({ ...cap, confirmed: true }, mode);
    persistCap(next);
    setFieldsPanelOpen(false);
    requestSend(
      mode === "both"
        ? "用量改为平台积分+游戏代价：在合适积木写 ai.prompt，关键按钮保留 timeMin/apCost；若勾了融入剧情则加 storyBridge+log。"
        : "用量改为平台积分：在合适积木上写 ai.prompt，让内容能按需现写刷新。",
      next,
    );
  };

  const connectTime = () => {
    if (adaptive) return;
    const mode: PhoneAppUsageMode = usageModeUsesAi(cap.usageMode) ? "both" : "game_cost";
    const next = withUsageMode({ ...cap, confirmed: true }, mode);
    persistCap(next);
    setFieldsPanelOpen(false);
    requestSend("接入游戏时间与行动点：给关键按钮写 timeMin（分钟）和/或 apCost，并写清楚的 log 反馈，让玩家感觉用这个应用要花本局的时间和精力。", next);
  };

  const connectStory = () => {
    if (adaptive) return;
    const next = { ...cap, storyBridge: true, confirmed: true };
    persistCap(next);
    setFieldsPanelOpen(false);
    requestSend("接入剧情：挑一个最关键的按钮写 action.storyBridge=true 并配非空 log，让应用里的操作能推进当前剧情。", next);
  };

  /** 功能注释：完整做应用流程——想法→选型→搭建→接游戏→提审→上架；当前步 = 第一个未完成 */
  const flowSteps = useMemo(() => {
    const hasIdea = turns.some((t) => t.role === "user");
    const hasSpec = cap.usageMode !== "unset" && (!nextPlanStage(app.plan) || !isKkPreviewEmpty(app));
    const built = !isKkPreviewEmpty(app);
    const hooked = adaptive || usedMetrics.length > 0 || cap.storyBridge;
    const reviewed = ["approved", "listed"].includes(app.status);
    const inReview = ["pending", "reviewing"].includes(app.status);
    return [
      { id: "idea", label: "想法", done: hasIdea, hint: "说一句你想做什么，或点上面的例子。" },
      { id: "spec", label: "规划", done: hasSpec, hint: "跟着助手分 5 步理清：做什么、给谁用、核心功能、页面、数据（含用量）。" },
      { id: "build", label: "搭建", done: built, hint: "让助手按你的选择把页面搭出来，再去「预览」点一点。" },
      {
        id: "hook",
        label: adaptive ? "通用" : "接游戏",
        done: hooked,
        hint: adaptive
          ? "通用应用不接游戏字段，可直接提审。"
          : "打开「游戏 SDK」，把展示和按钮接到本局字段、时间或剧情。",
      },
      { id: "review", label: "提审", done: reviewed, active: inReview, hint: inReview ? "审核进行中，结果会显示在上方卡片。" : "起好名字后提交审核，通过才能上架。" },
      { id: "publish", label: "上架", done: app.status === "listed", hint: "发布到应用商店，玩家就能在「今天」里看到。" },
    ];
  }, [turns, cap.usageMode, cap.storyBridge, adaptive, usedMetrics.length, app]);
  const flowIdx = Math.max(0, flowSteps.findIndex((s) => !s.done));
  const flowAllDone = flowSteps.every((s) => s.done);
  const [guideOpen, setGuideOpen] = useState(() => !app.turns.length);
  const runFlowStep = (id: string) => {
    if (id === "idea") { setStudioView("chat"); return; }
    if (id === "build") { if (cap.usageMode !== "unset") requestSend("按我已选的选项把应用完整搭出来。"); return; }
    if (id === "hook") { if (!adaptive) { setStudioView("chat"); setFieldsPanelOpen(true); } else onSubmitReview(); return; }
    if (id === "review") { onSubmitReview(); return; }
    if (id === "publish") onPublish();
  };

  const stopBusy = () => {
    cancelRef.current = true;
    setBusy(false);
    setStage("");
    setThinkLive("");
    setExecSteps([]);
    const lastUser = [...turns].reverse().find((t) => t.role === "user");
    if (lastUser?.text?.trim()) setLastFailed(lastUser.text.trim());
    setErr("已停止本轮生成。可以改一下说法再发，或点重试。");
  };

  /** 功能注释：直接进对话；用量 / 融入剧情由首轮提问卡问，不再弹制作偏好卡 */
  const requestSend = (raw: string, capOverride?: CapProfile, planOverride?: PlayerKkPlan) => {
    const text = raw.trim();
    if (!text || busy) return;
    if (!ai) { setErr("请先登录平台账号，才能对话生成应用。"); return; }
    setErr("");
    if (capOverride) { void send(text, capOverride, planOverride); return; }
    if (!cap.confirmed) {
      const next: CapProfile = {
        ...cap,
        confirmed: true,
        usageMode: "unset",
        usesAi: false,
      };
      setCap(next);
      patchPlayerKkApp(app.id, {
        cap: {
          scope: next.scope,
          usesAi: false,
          storyBridge: next.storyBridge,
          usageMode: "unset",
          confirmed: true,
        },
      });
      void send(text, next, planOverride);
      return;
    }
    void send(text, undefined, planOverride);
  };

  const send = async (raw: string, capOverride?: CapProfile, planOverride?: PlayerKkPlan) => {
    const text = raw.trim();
    if (!text || busy) return;
    if (!ai) { setErr("请先登录平台账号，才能对话生成应用。"); return; }
    // 功能注释：重试时丢掉失败助手条（或仅保留已写入的用户句），避免叠两条相同需求
    const last = turns[turns.length - 1];
    const prev = turns[turns.length - 2];
    const retrying = lastFailed === text && (
      (isKkWriteFailTurn(last) && prev?.role === "user" && prev.text === text)
      || (last?.role === "user" && last.text === text)
    );
    const hist = retrying
      ? (last?.role === "assistant" ? turns.slice(0, -1) : turns)
      : [...turns, { role: "user" as const, text }];
    // 功能注释：选型答句里若带用量 / 融入剧情，立刻回写能力清单，供本轮落地校验
    let activeCap = capOverride ?? cap;
    const inferred = inferUsageModeFromCreatorAnswer(text);
    const bridgePick = inferStoryBridgeFromCreatorAnswer(text);
    let capDirty = false;
    if (inferred && activeCap.usageMode === "unset") {
      activeCap = withUsageMode({ ...activeCap, confirmed: true }, inferred);
      capDirty = true;
    }
    if (bridgePick !== null && bridgePick !== activeCap.storyBridge) {
      activeCap = { ...activeCap, storyBridge: bridgePick, confirmed: true };
      capDirty = true;
    }
    if (capDirty) {
      setCap(activeCap);
      patchPlayerKkApp(app.id, {
        cap: {
          scope: activeCap.scope,
          usesAi: activeCap.usesAi,
          storyBridge: activeCap.storyBridge,
          usageMode: activeCap.usageMode,
          confirmed: true,
        },
      });
    }
    patchPlayerKkApp(app.id, { turns: hist });
    setInput("");
    setAskPicked([]);
    setAskCustom("");
    cancelRef.current = false;
    setBusy(true);
    setErr("");
    setLastFailed(null);
    setThinkLive("");
    setExecSteps([]);
    setStage("整理需求");
    const t0 = Date.now();
    try {
      const adaptive = activeCap.scope === "adaptive";
      const usage = effectiveUsage(activeCap.usageMode, activeCap.scope);
      const inspect = inspectScriptFeatures(worldFields);
      const draft = playerKkToDraft(app);
      const tools = phoneAppTools();
      // 功能注释：通用应用一律不给字段，模型和校验都看不到本局数值
      const promptFields = adaptive ? [] : gameFields.map((id) => {
        const hit = worldFields.find((f) => f.id === id);
        return { id, label: hit?.label || PHONE_APP_KNOWN_FIELD_LABELS[id] || id };
      });
      const draftSparse = isPhoneAppDraftSparse(draft) || isKkPreviewEmpty(app);
      // 功能注释：引导式规划——上一张提问卡属于哪一步，这句回答就写进哪一步；第一句话当「做什么」
      const plan: PlayerKkPlan = { ...(planOverride ?? app.plan ?? {}) };
      if (draftSparse && !plan.skipped && !retrying) {
        const askedStage = last?.role === "assistant" ? last.stage : undefined;
        if (askedStage && !String(plan[askedStage] || "").trim()) plan[askedStage] = text;
        else if (!String(plan.goal || "").trim()) plan.goal = text;
      }
      if (JSON.stringify(plan) !== JSON.stringify(app.plan ?? {})) patchPlayerKkApp(app.id, { plan });
      const planStage = draftSparse ? nextPlanStage(plan) : null;
      // 功能注释：规划没走完 → 本轮只问下一步；走完（或跳过）且草稿仍空 → 必须落地
      const firstAsk = planStage !== null;
      const mustBuild = draftSparse && planStage === null;
      const stageAskOk = (c: CreatorAskChoices | undefined) => planStage !== "data" || askCoversUsage(c, activeCap.scope);
      const capForJudge = {
        scope: activeCap.scope,
        usesAi: activeCap.usesAi,
        storyBridge: adaptive ? false : activeCap.storyBridge,
        usageMode: usage,
      };
      // 功能注释：校验用「本局已声明」全集，防止虚构在院日数等；提示里仍用玩家勾选的 promptFields
      const allowedMetrics = adaptive ? [] : (worldFields.length ? worldFields : promptFields).map((f) => f.id);
      const fieldsLabel = adaptive
        ? "通用应用 · 不接游戏字段"
        : (promptFields.length ? promptFields : worldFields)
          .map((f) => f.label)
          .filter(Boolean)
          .slice(0, 4)
          .join(" / ");
      const judgeOpts = { cap: capForJudge, allowedMetrics };
      const usageLand =
        usage === "unset"
          ? `【能力落地·用量未确认】禁止改草稿落地；必须先问清用量（${usageOptsText(activeCap.scope)}）。`
          : usage === "local"
            ? "【能力落地·纯本地】禁止写 ai.prompt；必须有可结算主操作（effects/once/cooldown/log/timeMin 等）。"
            : usage === "platform_ai"
              ? "【能力落地·平台积分】至少一个 text/list/feed 写 ai.prompt；刷新走平台扣点。可另加本地结算按钮。"
              : usage === "game_cost"
                ? "【能力落地·游戏代价】禁止写 ai.prompt；关键按钮必须写 timeMin 和/或 apCost，并有可感知反馈。"
                : "【能力落地·平台积分+游戏代价】既要 ai.prompt，关键按钮也要 timeMin/apCost。";
      const system = [
        buildPhoneAppSystemPrompt(draft, promptFields),
        adaptive ? "" : buildGameFieldsPromptLine(promptFields.map((f) => f.id)),
        capPromptLine(activeCap),
        designPromptLine(app),
        usageLand,
        adaptive
          ? "【能力落地·通用】可结算主操作只用 once / cooldownDays / 非空 log；禁止 effects 改游戏指标、禁止 storyBridge / apCost / timeMin。"
          : activeCap.storyBridge
          ? "【能力落地·融入剧情】至少一个按钮 action.storyBridge=true，并写非空 log。"
          : "【能力落地】默认不要加 storyBridge 按钮。",
        // 功能注释：字段信息只给模型当边界；首轮先问清需求，别把「探测」当主任务
        adaptive
          ? "通用应用：不存在任何可用游戏字段，也不要提「本局」数值。"
          : inspect.currencyLabel
            ? `本局可用货币字段：「${inspect.currencyLabel}」。仅当玩家明确要接金钱且该字段在可用列表中时才可用。`
            : "本局无货币字段。禁止假设 money/豆/银两一定存在。",
        planStage
          ? planAskLine(planStage, plan, {
            usageOpts: usageOptsText(activeCap.scope),
            adaptive,
            fieldsHint: adaptive ? "" : (worldFields.map((f) => f.label).filter(Boolean).slice(0, 5).join(" / ")),
          })
          : planSummaryLine(plan),
        mustBuild && activeCap.usageMode === "unset"
          ? `玩家已回答选型，但答句里还看不出用量形态：本轮禁止落地。请再调用 ${ASK_CREATOR_TOOL_NAME}，只补问用量（${usageOptsText(activeCap.scope)}），不要改草稿。`
          : "",
        mustBuild && activeCap.usageMode !== "unset"
          ? `玩家已回答过选型（用量=${usageModeLabel(usage)}），草稿仍几乎为空：本轮禁止再调用 ${ASK_CREATOR_TOOL_NAME}，必须立刻落地——按做软件思维定主任务与「点什么→改什么→看到什么」，再调用改草稿工具；多主分区给页面写 tab + tabIcon（≥2，内置 SVG）；禁止氛围空壳/静态课表海报、禁止虚构未声明指标、禁止再交空改动。`
          : "",
        refImage
          ? `视觉参考图：已上传（data URL，长度 ${refImage.length}）。请尽量贴近参考图的配色、布局密度、字号层级与留白，再落实成 kkapp 页面与积木。`
          : "",
        !firstAsk
          ? "若本轮已交付可用页面，可在回复末尾另起最多 3 行，每行以「→ 」开头写一句可点的下一步建议（如「→ 加个截止日期」）。"
          : "",
      ].filter(Boolean).join("\n\n");
      const messages: ChatMsg[] = [
        { role: "system", content: system },
        ...hist.slice(-10).map((t) => ({ role: t.role, content: t.text })),
      ];
      const toCalls = (calls: { name: string; args: unknown }[]) =>
        calls.map((c) => ({
          name: c.name,
          arguments: c.args && typeof c.args === "object" && !Array.isArray(c.args)
            ? (c.args as Record<string, unknown>)
            : undefined,
        }));
      // 功能注释：落地轮提高一点推理，方便写出正常做软件步骤
      const runCfg = {
        ...baseCfg,
        reasoningEffort:
          mustBuild || !firstAsk
            ? (baseCfg.reasoningEffort && baseCfg.reasoningEffort !== "none" ? baseCfg.reasoningEffort : "medium")
            : (baseCfg.reasoningEffort && baseCfg.reasoningEffort !== "none" ? baseCfg.reasoningEffort : "low"),
      };

      // 功能注释：B 流程——先梳理需求（含用量），答完再落地；字段核对只在落地轮出现
      const capLandDetail = [
        PLAYER_KK_SCOPE_LABEL[activeCap.scope],
        usageModeLabel(usage),
        !adaptive && activeCap.storyBridge ? "含融入剧情" : "无融入剧情",
      ].join(" · ");
      const canLandNow = mustBuild && activeCap.usageMode !== "unset";
      const pipeline: PlayerKkExecStep[] = planStage
        ? [{ label: "引导规划", detail: `第 ${planStageIndex(planStage) + 1}/5 步 · ${planStageLabel(planStage)}` }]
        : canLandNow
          ? [
            { label: "按你的选择落地", detail: text.length > 36 ? `${text.slice(0, 36)}…` : text },
            { label: "理清产品目标", detail: "主任务是什么、点什么→改什么" },
            { label: "设计页面流", detail: "主分区写 tab + SVG 图标 · 详情页用 go" },
            { label: "核对本局数据", detail: fieldsLabel || "无已选字段 · 禁止虚构指标" },
          ]
          : mustBuild
            ? [{ label: "补问用量形态", detail: usageOptsText(activeCap.scope) }]
            : [{ label: "理解本轮需求", detail: text.length > 36 ? `${text.slice(0, 36)}…` : text }];
      setExecSteps([...pipeline]);

      setStage(canLandNow ? "搭建页面中" : firstAsk || (mustBuild && activeCap.usageMode === "unset") ? "梳理需求" : "模型思考中");
      // 功能注释：边收思维链边刷 ThinkPanel，避免只剩「模型思考中」空壳
      const pushThink = (reasoning?: string, calls?: ToolCall[], content?: string) => {
        const next = mergeThink(reasoning, calls, content);
        if (next) setThinkLive(next);
      };
      let out = await completeWithTools(runCfg, messages, tools, 90_000, (reasoning) => pushThink(reasoning));
      if (cancelRef.current) return;
      let think = mergeThink(out.reasoning, out.calls, out.text);
      if (think) setThinkLive(think);
      let judged = judgePhoneAppTurn(draft, { text: out.text, toolCalls: toCalls(out.calls) }, judgeOpts);
      // 功能注释：两阶段硬闸——首轮只允许追问（须含用量）；用量确认后才允许落地
      const gateClarifyThenBuild = (j: typeof judged): typeof judged => {
        if (firstAsk) {
          // 首轮就算已经改了草稿，也整轮作废，先把需求问清楚
          if (j.applied || out.calls.some((c) => c.name === "apply_phone_app_edit")) {
            return {
              ...j,
              draft,
              applied: false,
              choices: j.choices,
              needsRepair: !j.choices || !stageAskOk(j.choices),
              issues: j.choices
                ? (stageAskOk(j.choices) ? [] : [`「数据」这一步的提问必须包含用量选项：${usageOptsText(activeCap.scope)}`])
                : [`规划还没走完：本轮只能调用 ${ASK_CREATOR_TOOL_NAME} 问「${planStageLabel(planStage ?? undefined)}」这一步；禁止改草稿`],
              summary: "",
              displayText: j.choices
                ? (j.choices.question || j.displayText)
                : [j.displayText, "先确认选项（含用量），确认后再生成页面。"].filter(Boolean).join("\n\n"),
            };
          }
          if (!j.choices) {
            return {
              ...j,
              needsRepair: true,
              issues: [`必须调用 ${ASK_CREATOR_TOOL_NAME} 给出 question 与 3~5 个可点 options，只问「${planStageLabel(planStage ?? undefined)}」这一步；不能只回一句空话`],
            };
          }
          if (!stageAskOk(j.choices)) {
            return {
              ...j,
              needsRepair: true,
              issues: [`「数据」这一步必须把用量形态都写成可点选项：${usageOptsText(activeCap.scope)}`],
            };
          }
        }
        if (mustBuild && activeCap.usageMode === "unset") {
          // 功能注释：答句没抽出用量时，只允许再问用量，禁止落地
          if (j.applied) {
            return {
              ...j,
              draft,
              applied: false,
              needsRepair: true,
              issues: [`用量形态尚未确认，禁止写入页面；请先让制作人选：${usageOptsText(activeCap.scope)}`],
              summary: "",
              displayText: [j.displayText, "还差一步：请确认用量怎么接，确认后再生成页面。"].filter(Boolean).join("\n\n"),
            };
          }
          if (!j.choices) {
            return {
              ...j,
              needsRepair: true,
              issues: [`用量未确认：请调用 ${ASK_CREATOR_TOOL_NAME} 补问用量（${usageOptsText(activeCap.scope)}），本轮不要改草稿`],
            };
          }
          if (!askCoversUsage(j.choices, activeCap.scope)) {
            return {
              ...j,
              needsRepair: true,
              issues: [`补问用量时，options 须覆盖 ${usageOptsText(activeCap.scope)}`],
            };
          }
          return j;
        }
        if (canLandNow && (j.choices || !j.applied)) {
          if (j.choices && !j.applied) {
            return {
              ...j,
              choices: undefined,
              needsRepair: true,
              issues: [`玩家已答过选型（含用量），禁止再调用 ${ASK_CREATOR_TOOL_NAME}；本轮必须调用改草稿工具，按他的选择写出可用页面`],
            };
          }
          if (!j.applied && !j.needsRepair) {
            return {
              ...j,
              needsRepair: true,
              issues: j.issues.length
                ? j.issues
                : ["草稿仍几乎为空：请按玩家已选选项落地首页、可结算主操作与底栏 Tab，不要只聊天"],
            };
          }
        }
        return j;
      };
      judged = gateClarifyThenBuild(judged);
      // 功能注释：以闸门后的 applied 为准；首轮被作废的改草稿不算「已落地」
      let triedBuild = judged.applied;
      const ensureCapLand = () => {
        if (pipeline.some((s) => s.label === "落地能力清单")) return;
        pipeline.push({ label: "落地能力清单", detail: capLandDetail });
        setExecSteps([...pipeline]);
      };
      const ensureProductSteps = () => {
        if (pipeline.some((s) => s.label === "理清产品目标")) return;
        pipeline.push(
          { label: "理清产品目标", detail: "主任务是什么、打开后能做什么" },
          { label: "设计页面流", detail: "主分区写 tab + SVG 图标 · 详情页用 go" },
          { label: "核对本局数据", detail: fieldsLabel || "无已选字段 · 禁止虚构指标" },
        );
      };
      if (triedBuild) {
        setStage("落地能力清单");
        ensureProductSteps();
        ensureCapLand();
        setExecSteps([...pipeline]);
      }
      for (const c of out.calls) {
        pipeline.push({ label: TOOL_THINK_LABEL[c.name] || "处理你的需求" });
        setExecSteps([...pipeline]);
      }
      if (judged.choices) {
        pipeline.push({ label: "向你确认选项", detail: judged.choices.question });
        setExecSteps([...pipeline]);
      }

      if (judged.needsRepair) {
        setStage("修复未通过项");
        pipeline.push({ label: "修复未通过项", detail: judged.issues.slice(0, 2).join("；") });
        setExecSteps([...pipeline]);
        out = await completeWithTools(
          runCfg,
          [
            ...messages,
            { role: "assistant", content: out.text || "（修改未通过检查）" },
            { role: "user", content: buildPhoneAppRepairUser(judged.issues) },
          ],
          tools,
          90_000,
          (reasoning) => pushThink([think, reasoning].filter(Boolean).join("\n\n")),
        );
        if (cancelRef.current) return;
        think = [think, mergeThink(out.reasoning, out.calls, out.text)].filter(Boolean).join("\n\n");
        if (think) setThinkLive(think);
        for (const c of out.calls) {
          pipeline.push({ label: TOOL_THINK_LABEL[c.name] || "处理你的需求" });
          setExecSteps([...pipeline]);
        }
        judged = gateClarifyThenBuild(
          judgePhoneAppTurn(draft, { text: out.text, toolCalls: toCalls(out.calls) }, judgeOpts),
        );
        if (judged.choices) {
          pipeline.push({ label: "向你确认选项", detail: judged.choices.question });
          setExecSteps([...pipeline]);
        }
        if (judged.applied) {
          triedBuild = true;
          ensureProductSteps();
          ensureCapLand();
          setExecSteps([...pipeline]);
        }
      }

      // 功能注释：真正改过 / 试过改草稿才记「最终校验」；含产品逻辑（空壳/假字段）
      if (judged.applied || (triedBuild && !judged.choices)) {
        setStage("最终校验");
        if (judged.applied) {
          pipeline.push({ label: "最终校验", detail: "结构 + 能力 + 产品逻辑通过，已写入草稿" });
        } else if (judged.issues.length) {
          pipeline.push({
            label: "最终校验",
            detail: `未通过：${judged.issues.slice(0, 2).join("；")}`,
          });
        } else {
          pipeline.push({ label: "最终校验", detail: "本轮无新改动可写入" });
        }
        setExecSteps([...pipeline]);
      }

      if (cancelRef.current) return;
      const thinkSecs = Math.max(1, Math.round((Date.now() - t0) / 1000));
      // 功能注释：收尾时按结果重建步骤条，避免只剩「探测」一步、看不到做软件过程
      const stepsFinal: PlayerKkExecStep[] = [];
      const pushFinal = (label: string, detail?: string) => {
        if (stepsFinal.some((s) => s.label === label && s.detail === detail)) return;
        stepsFinal.push({ label, ...(detail ? { detail } : {}) });
      };
      if (judged.choices && !judged.applied) {
        pushFinal("梳理你的需求", text.length > 36 ? `${text.slice(0, 36)}…` : text);
        pushFinal("向你确认选项", judged.choices.question);
      } else if (judged.applied || triedBuild) {
        pushFinal("按你的选择落地", text.length > 36 ? `${text.slice(0, 36)}…` : text);
        pushFinal("理清改动目标", mustBuild ? "从零搭出可点主任务与页面流" : "对照你的这句话，改哪些页、补什么");
        pushFinal("设计信息结构", "主分区底部 Tab 切换 · 详情页按钮进入");
        pushFinal("核对本局数据", fieldsLabel || "无已选字段 · 禁止虚构指标");
        pushFinal("落地能力清单", capLandDetail);
        if (pipeline.some((s) => s.label === "修复未通过项") || judged.issues.length) {
          pushFinal("修复未通过项", judged.issues.slice(0, 2).join("；") || "按检查意见重交");
        }
        const editCalls = out.calls.filter((c) => c.name === "apply_phone_app_edit").length;
        if (editCalls || judged.applied) {
          pushFinal("改写应用草稿和页面", judged.summary || (judged.applied ? "已合并进草稿" : "已提交改动"));
        }
        for (const c of out.calls) {
          if (c.name === "apply_phone_app_edit") continue;
          pushFinal(TOOL_THINK_LABEL[c.name] || "处理你的需求");
        }
        if (judged.applied) {
          pushFinal("最终校验", "结构 + 能力 + 产品逻辑通过，已写入草稿");
        } else if (judged.issues.length) {
          pushFinal("最终校验", `未通过：${judged.issues.slice(0, 2).join("；")}`);
        } else {
          pushFinal("最终校验", "本轮无新改动可写入");
        }
      } else {
        pushFinal("理解本轮需求", text.length > 36 ? `${text.slice(0, 36)}…` : text);
        pushFinal("整理回复", "本轮未改草稿");
      }
      setExecSteps(stepsFinal);
      // 功能注释：回合结束后不落库 think/steps——深度思考只在生成中给玩家看一眼
      // 功能注释：仅「改草稿失败 / 校验未过」标失败；普通闲聊不弹重试
      const failText = judged.displayText || "";
      const writeFailed = !judged.applied && !judged.choices && (
        judged.issues.length > 0
        || triedBuild
        || /没有写入草稿|没有可应用的修改|修改未写入/.test(failText)
      );
      if (writeFailed) setLastFailed(text);
      patchPlayerKkApp(app.id, {
        ...(judged.applied ? {
          ...applyPhoneAppDraftToPlayerKk(app, judged.draft),
          // 功能注释：已上架/已通过的二次编辑冻结商店版本，并回到待审
          ...markPlayerKkNeedsReview(app),
        } : {}),
        turns: [...hist, {
          role: "assistant",
          text: failText || "这轮没有可应用的修改。",
          ...(judged.choices ? { choices: judged.choices } : {}),
          ...(judged.choices && planStage ? { stage: planStage } : {}),
          ...(judged.applied ? { applied: true } : {}),
          ...(writeFailed ? { failed: true } : {}),
          thinkSecs,
        }],
      });
      // 功能注释：对齐参考——生成后留在对话看收尾与跟进 chip，预览由玩家自己切
    } catch (e) {
      if (cancelRef.current) return;
      const fe = friendlyAIError(e);
      setErr([fe.title, fe.text].filter(Boolean).join(" · "));
      setLastFailed(text);
      patchPlayerKkApp(app.id, { turns: hist });
      setInput(text);
    } finally {
      if (!cancelRef.current) {
        setBusy(false);
        setStage("");
        setThinkLive("");
        setExecSteps([]);
      }
    }
  };

  const showStarter = !turns.length;
  /** 功能注释：草稿还空且规划没走完时，对话顶部挂五步进度 */
  const planStageNow = isKkPreviewEmpty(app) ? nextPlanStage(app.plan) : null;

  return (
    <div ref={rootRef} className="flex h-full min-h-0 flex-col" data-kk-studio="1" data-kk-wide={wide ? "1" : "0"}>
      <div
        className="flex shrink-0 gap-5 border-b px-4"
        style={{ borderColor: LINE }}
        role="tablist"
        aria-label="工坊视图"
      >
        {([
          ["chat", "对话"],
          ...(wide ? [] : [["preview", "预览"] as const]),
          ["plan", "方案"],
        ] as const).map(([key, label]) => {
          const on = studioView === key || (wide && key === "chat" && studioView === "preview");
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setStudioView(key)}
              className="px-0.5 pb-2.5 pt-1.5 text-[14px] font-semibold tracking-[0.01em] transition"
              style={{
                color: on ? ACCENT : INK_SOFT,
                borderBottom: on ? `2.5px solid ${ACCENT}` : "2.5px solid transparent",
              }}
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* 功能注释：流程向导——一眼看到做到第几步、下一步做什么；适用范围（专属 / 通用）在这里切 */}
      <div className="shrink-0 border-b px-3 py-2" style={{ borderColor: LINE, background: BG }} data-kk-flow-guide="1">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setGuideOpen((v) => !v)}
            aria-expanded={guideOpen}
            className="flex min-w-0 flex-1 items-center gap-2 text-left"
          >
            <span className="flex shrink-0 items-center gap-[3px]" aria-hidden>
              {flowSteps.map((s, i) => (
                <span
                  key={s.id}
                  className="h-[5px] rounded-full transition-all"
                  style={{
                    width: i === flowIdx && !flowAllDone ? 16 : 6,
                    background: s.done
                      ? ACCENT
                      : i === flowIdx
                        ? `color-mix(in srgb, ${ACCENT} 55%, transparent)`
                        : `color-mix(in srgb, var(--ink) 12%, transparent)`,
                  }}
                />
              ))}
            </span>
            <span className="min-w-0 truncate text-[12px] font-semibold text-ink">
              {flowAllDone ? "已上架 · 可继续迭代" : `第 ${flowIdx + 1}/6 步 · ${flowSteps[flowIdx].label}`}
            </span>
            <span className="shrink-0 text-[10.5px] text-ink-soft">{guideOpen ? "收起" : "展开"}</span>
          </button>
          <div
            className="flex shrink-0 rounded-full p-[2px]"
            style={{ background: `color-mix(in srgb, var(--ink) 6%, ${CARD})` }}
            role="radiogroup"
            aria-label="适用范围"
          >
            {(["script", "adaptive"] as const).map((s) => {
              const on = cap.scope === s;
              return (
                <button
                  key={s}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  disabled={busy}
                  onClick={() => switchScope(s)}
                  className="rounded-full px-2.5 py-1 text-[11px] font-bold leading-none transition disabled:opacity-50"
                  style={on ? { background: ACCENT, color: "#fff" } : { color: INK_SOFT }}
                >
                  {PLAYER_KK_SCOPE_LABEL[s]}
                </button>
              );
            })}
          </div>
        </div>
        {guideOpen ? (
          <div className="mt-2 space-y-2">
            <ol className="grid grid-cols-6 gap-1">
              {flowSteps.map((s, i) => {
                const cur = i === flowIdx && !flowAllDone;
                return (
                  <li key={s.id} className="flex flex-col items-center gap-1">
                    <span
                      className="grid h-[22px] w-[22px] place-items-center rounded-full text-[10.5px] font-bold"
                      style={
                        s.done
                          ? { background: ACCENT, color: "#fff" }
                          : cur
                            ? { boxShadow: `inset 0 0 0 1.5px ${ACCENT}`, color: ACCENT, background: CARD }
                            : { boxShadow: `inset 0 0 0 1px ${LINE}`, color: INK_SOFT, background: CARD }
                      }
                    >
                      {s.done ? <IconCheck size={12} /> : i + 1}
                    </span>
                    <span className={`text-[10.5px] leading-none ${cur ? "font-bold text-ink" : "text-ink-soft"}`}>{s.label}</span>
                  </li>
                );
              })}
            </ol>
            <div
              className="flex items-center gap-2 rounded-[0.8rem] px-2.5 py-2"
              style={{ background: `color-mix(in srgb, ${ACCENT} 7%, ${CARD})` }}
            >
              <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-ink">
                {flowAllDone ? "改完内容会自动回到待审，商店先保留旧版。" : flowSteps[flowIdx].hint}
              </p>
              {!flowAllDone && ["build", "hook", "review", "publish"].includes(flowSteps[flowIdx].id)
                && !(flowSteps[flowIdx].id === "build" && cap.usageMode === "unset")
                && !(flowSteps[flowIdx].id === "review" && flowSteps[flowIdx].active) ? (
                <button
                  type="button"
                  disabled={busy || !ai}
                  onClick={() => runFlowStep(flowSteps[flowIdx].id)}
                  className="shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold text-white disabled:opacity-40"
                  style={{ background: ACCENT }}
                >
                  {{ build: "开始搭建", hook: adaptive ? "提交审核" : "打开 SDK", review: "提交审核", publish: "发布" }[flowSteps[flowIdx].id as "build" | "hook" | "review" | "publish"]}
                </button>
              ) : null}
            </div>
            <p className="px-0.5 text-[10.5px] leading-snug text-ink-soft">
              {adaptive
                ? "通用：任何作品都能装，禁止接入游戏字段、时间和剧情。"
                : `本游戏专属：只在《${app.origin?.worldName || "本作品"}》里推荐和使用，可接本局字段；商店「今天」会标明专属。`}
            </p>
          </div>
        ) : null}
      </div>

      {studioView === "plan" ? (
        <KkPlanPane
          app={app}
          scopeLabel={PLAYER_KK_SCOPE_LABEL[cap.scope]}
          usageLabel={usageModeLabel(effectiveUsage(cap.usageMode, cap.scope))}
          designName={designDirectionFor(app).name}
          fieldLabel={fieldLabel}
          onBackToChat={() => setStudioView("chat")}
          onAsk={(text) => { setStudioView("chat"); requestSend(text); }}
          busy={busy || !ai}
        />
      ) : (
      <div className="flex min-h-0 flex-1">
      {studioView === "chat" || wide ? (
        <div className="relative flex min-h-0 min-w-0 flex-1 flex-col">
          <div
            className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-2.5"
            style={{ background: "color-mix(in srgb, var(--ink) 3.5%, var(--paper))" }}
            role="log"
            aria-live="polite"
          >
            <ReviewStatusCard
              app={app}
              reviewStep={reviewStep}
              onSubmitReview={onSubmitReview}
              onPublish={onPublish}
            />
            {planStageNow && turns.length > 0 ? (
              <PlanProgress
                plan={app.plan}
                current={planStageNow}
                disabled={busy || !ai}
                onSkip={() => {
                  const next = { ...(app.plan ?? {}), skipped: true };
                  patchPlayerKkApp(app.id, { plan: next });
                  requestSend("剩下没聊到的部分你按这类应用的常见做法决定，直接把应用搭出来。", undefined, next);
                }}
              />
            ) : null}
            {showStarter ? (
              <>
                {/* 功能注释：开场卡——问候 / 示例 / 参考图 / 提示分层留白，避免挤成一团 */}
                <div
                  className="rounded-[1.1rem] border px-3.5 py-3 text-[13px] leading-snug text-ink"
                  style={{
                    borderColor: `color-mix(in srgb, var(--ink) 8%, ${LINE})`,
                    background: `color-mix(in srgb, var(--ink) 2%, ${CARD})`,
                    boxShadow: "0 1px 0 color-mix(in srgb, var(--ink) 3%, transparent)",
                  }}
                >
                  {ai ? (
                    <>
                      <p className="text-[13.5px] font-medium leading-[1.55] text-ink">
                        嗨{game?.player?.name ? `，${game.player.name}` : ""}～想做什么应用？点例子或直接说，我会分 5 步帮你理清思路。
                      </p>
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {starterIdeasFor(app.id).map((ex) => (
                          <button
                            key={ex}
                            type="button"
                            disabled={busy || !ai}
                            onClick={() => requestSend(ex)}
                            className="rounded-full border px-2.5 py-1 text-[11.5px] font-semibold text-ink transition active:scale-[0.98] disabled:opacity-40"
                            style={{
                              borderColor: `color-mix(in srgb, ${ACCENT} 26%, ${LINE})`,
                              background: CARD,
                            }}
                          >
                            {ex}
                          </button>
                        ))}
                      </div>
                    </>
                  ) : (
                    <p className="text-[12.5px] leading-relaxed">请先登录平台账号，再回来对话生成应用。</p>
                  )}

                  <div
                    className="mt-3 flex items-center gap-2.5 rounded-[0.9rem] border px-3 py-2"
                    style={{
                      borderColor: `color-mix(in srgb, ${ACCENT} 16%, ${LINE})`,
                      background: `color-mix(in srgb, ${ACCENT} 5%, ${CARD})`,
                    }}
                  >
                    <span className="shrink-0 text-[12px] font-bold text-ink">参考图</span>
                    {refImage ? (
                      <>
                        <img src={refImage} alt="" className="h-9 w-9 rounded-lg object-cover ring-1 ring-black/5" />
                        <button type="button" onClick={() => setRefImage("")} className="text-[11.5px] font-semibold text-ink-soft">
                          移除
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="min-w-0 flex-1 text-[11px] text-ink-soft/75">可选，贴近配色与布局</span>
                        <label
                          className="flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-1 text-[11.5px] font-bold"
                          style={{
                            borderColor: `color-mix(in srgb, ${ACCENT} 36%, ${LINE})`,
                            color: ACCENT,
                            background: CARD,
                          }}
                        >
                          <span aria-hidden>↑</span>
                          {refBusy ? "读取中…" : "上传"}
                          <input
                            type="file"
                            accept="image/*"
                            hidden
                            disabled={refBusy || busy}
                            onChange={(e) => { void onPickRef(e.target.files?.[0]); e.target.value = ""; }}
                          />
                        </label>
                      </>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center gap-2 px-0.5" data-kk-design-direction="1">
                    <span className="shrink-0 text-[11px] font-bold text-ink">设计方向</span>
                    <span className="min-w-0 flex-1 truncate text-[11.5px] text-ink-soft">
                      <b className="font-semibold text-ink">{designDirectionFor(app).name}</b> · {designDirectionFor(app).layout}
                    </span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => patchPlayerKkApp(app.id, { design: designIndexFor(app) + 1 + Math.floor(Math.random() * (DESIGN_DIRECTIONS.length - 1)) })}
                      className="shrink-0 text-[11.5px] font-bold disabled:opacity-40"
                      style={{ color: ACCENT }}
                    >
                      换一个
                    </button>
                  </div>
                  <p className="mt-2.5 text-[11px] leading-[1.5] text-ink-soft">
                    {adaptive
                      ? "先说想做什么；答完选项后我会直接搭出来。这是通用应用，不会接游戏字段。"
                      : "先说想做什么；答完选项后我会直接搭出来。要联通本局数值、时间或剧情，点底部「游戏 SDK」。"}
                  </p>
                </div>
              </>
            ) : null}

            {turns.map((t, i) => {
              const isLast = i === turns.length - 1;
              const ask = t.role === "assistant" && isLast && !busy ? t.choices : undefined;
              const showFollow = t.role === "assistant" && isLast && !busy && !ask && followUps.length > 0;
              // 功能注释：有提问卡时问句进卡头，气泡若与 question 同义则藏掉，对齐参考「提问」卡独占
              const askQ = ask?.question?.trim() || "";
              const bubbleText = String(t.text || "").trim();
              const hideAskBubble = !!(ask?.options?.length && (
                !bubbleText
                || bubbleText === askQ
                || (askQ && (bubbleText.includes(askQ) || askQ.includes(bubbleText)))
              ));
              return (
                <div key={`${t.role}-${i}`} className={`flex flex-col gap-1.5 ${t.role === "user" ? "items-end" : "items-stretch"}`}>
                  {/* 功能注释：深度思考只在生成中显示；输出完成后不再挂历史面板 */}
                  {t.role === "user" || (bubbleText && !hideAskBubble) ? (
                    <div
                      className={`max-w-[92%] whitespace-pre-wrap rounded-[1.05rem] px-3.5 py-2.5 text-[13.5px] leading-[1.55] ${
                        t.role === "user" ? "self-end text-white" : "self-start border border-line text-ink"
                      }`}
                      style={
                        t.role === "assistant"
                          ? { background: `color-mix(in srgb, var(--ink) 3%, ${CARD})` }
                          : { background: `color-mix(in srgb, ${ACCENT} 82%, #1a3a3e)` }
                      }
                    >
                      {t.text}
                    </div>
                  ) : null}
                  {ask?.options?.length ? (
                    <AskQuestionCard
                      stage={t.stage}
                      question={ask.question || bubbleText || "请选一下"}
                      options={ask.options}
                      multiSelect={!!ask.multiSelect}
                      picked={askPicked}
                      custom={askCustom}
                      disabled={busy || !ai}
                      onToggle={(opt) => {
                        if (ask.multiSelect) {
                          setAskPicked((prev) => (prev.includes(opt) ? prev.filter((x) => x !== opt) : [...prev, opt]));
                          return;
                        }
                        setAskPicked((prev) => (prev[0] === opt ? [] : [opt]));
                      }}
                      onCustom={setAskCustom}
                      onConfirm={() => {
                        const picked = [...askPicked, askCustom.trim()].filter(Boolean).join("、");
                        if (picked) requestSend(picked);
                      }}
                    />
                  ) : null}
                  {showFollow ? (
                    <div className="flex max-w-[96%] flex-wrap gap-1.5 self-start pl-0.5">
                      {followUps.map((tip) => (
                        <button
                          key={tip}
                          type="button"
                          disabled={!ai}
                          onClick={() => requestSend(tip)}
                          className="rounded-full border px-3 py-1.5 text-[12.5px] font-medium text-ink transition active:scale-[0.98] disabled:opacity-40"
                          style={{
                            borderColor: `color-mix(in srgb, var(--ink) 10%, ${LINE})`,
                            background: `color-mix(in srgb, var(--ink) 2.5%, ${CARD})`,
                          }}
                        >
                          → {tip}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {/* 功能注释：本轮写入草稿后给「预览已更新」入口；宽屏右侧已同步，不再提示 */}
                  {t.role === "assistant" && t.applied && !wide ? (
                    <button
                      type="button"
                      onClick={() => setStudioView("preview")}
                      className="inline-flex items-center gap-1.5 self-start rounded-full px-3 py-1 text-[11.5px] font-bold transition active:scale-[0.98]"
                      style={{ background: `color-mix(in srgb, ${ACCENT} 12%, ${CARD})`, color: ACCENT }}
                    >
                      <span className="h-1.5 w-1.5 rounded-full" style={{ background: ACCENT }} aria-hidden />
                      预览已更新 · 去看看
                    </button>
                  ) : null}
                  {/* 功能注释：未写入草稿 / 校验失败时给一键重试，不必改口再发 */}
                  {isLast && !busy && !ask && isKkWriteFailTurn(t) ? (
                    <div className="flex items-center gap-2 self-start pl-0.5">
                      <button
                        type="button"
                        disabled={!ai || !lastFailed}
                        onClick={() => lastFailed && requestSend(lastFailed)}
                        className="rounded-full border px-3.5 py-1.5 text-[12.5px] font-bold text-ink transition active:scale-[0.98] disabled:opacity-40"
                        style={{
                          borderColor: `color-mix(in srgb, ${ACCENT} 35%, ${LINE})`,
                          background: `color-mix(in srgb, ${ACCENT} 10%, ${CARD})`,
                          color: "var(--jade-deep, var(--jade))",
                        }}
                      >
                        重试
                      </button>
                      <span className="text-[11px] text-ink-soft">按上一句需求再生成一版</span>
                    </div>
                  ) : null}
                </div>
              );
            })}

            {/* 功能注释：忙时进度只在 ThinkPanel；底栏对话输入舱始终保留，不换成「正在生成」条 */}
            {busy ? (
              <ThinkPanel
                text={thinkLive}
                live
                seconds={busySecs}
                stage={stage}
                onStop={stopBusy}
              />
            ) : null}
            {err ? (
              <div className="flex items-center justify-between gap-2 rounded-xl bg-[#fff4e5] px-3 py-2 text-[12px] text-[#c66a00]">
                <span className="min-w-0 flex-1 leading-snug">{err}</span>
                {lastFailed ? (
                  <button
                    type="button"
                    disabled={!ai || busy}
                    onClick={() => requestSend(lastFailed)}
                    className="shrink-0 rounded-full border border-[#c66a00]/35 bg-white/70 px-3 py-1 text-[12px] font-bold text-[#c66a00] disabled:opacity-40"
                  >
                    重试
                  </button>
                ) : null}
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          {/* 功能注释：底部对话栏始终保留；生成中禁用发送，进度与停止只在上方 ThinkPanel */}
          <div
            className="relative shrink-0 space-y-2 px-3 pb-2.5 pt-2"
            style={{
              background: `linear-gradient(180deg, color-mix(in srgb, ${BG} 0%, transparent) 0%, ${BG} 22%)`,
            }}
          >
            {/* 功能注释：窄屏悬浮实时小窗——对话里改需求，小窗跟着刷新；点开进完整预览 */}
            {!wide && pipOpen && !isKkPreviewEmpty(app) && !fieldsPanelOpen ? (
              <LivePip app={app} onOpen={() => setStudioView("preview")} onClose={() => setPipOpen(false)} />
            ) : null}
            {!wide && !pipOpen && !isKkPreviewEmpty(app) ? (
              <button
                type="button"
                onClick={() => setPipOpen(true)}
                className="absolute bottom-full right-3 mb-2 rounded-full px-2.5 py-1 text-[11px] font-bold shadow-sm"
                style={{ background: CARD, color: ACCENT, boxShadow: `0 0 0 1px ${LINE}` }}
              >
                实时预览
              </button>
            ) : null}
            {!busy && platform ? (
              <AiRoutePicker capability="text" compact title="模型" billCurrency="kk" />
            ) : !busy && ai ? (
              <label className="flex items-center gap-2 px-0.5 text-[11.5px] text-ink-soft">
                <span className="shrink-0 font-bold">模型</span>
                <select
                  value={baseCfg.model}
                  onChange={(e) => pickPersonalModel(e.target.value)}
                  className="min-w-0 flex-1 rounded-full border border-line/80 bg-paper px-2.5 py-1.5 text-[12px] text-ink outline-none"
                >
                  {Array.from(new Set([baseCfg.model, ...personalModels].filter(Boolean))).map((m) => (
                    <option key={m} value={m}>{m}</option>
                  ))}
                </select>
              </label>
            ) : null}

            {/* 功能注释：联通字段面板贴输入区——先勾选本局哪个字段，再一键接入 */}
            {!busy && fieldsPanelOpen ? (
              <div
                className="rounded-[1rem] border px-3 py-2.5"
                style={{
                  borderColor: `color-mix(in srgb, ${ACCENT} 28%, ${LINE})`,
                  background: `color-mix(in srgb, ${ACCENT} 6%, ${CARD})`,
                }}
                data-kk-field-link-panel="1"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[12.5px] font-bold text-ink">游戏 SDK</p>
                    <p className="mt-0.5 text-[11px] leading-snug text-ink-soft">
                      {adaptive
                        ? "通用应用只能用平台能力，游戏字段 / 时间 / 剧情已锁定。"
                        : "选一项能力让助手接进应用；数值类先勾字段再接入。"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFieldsPanelOpen(false)}
                    className="shrink-0 text-[11px] font-semibold text-ink-soft"
                  >
                    收起
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-2 gap-1.5">
                  {[
                    { id: "ai", title: "平台 AI", desc: "内容按需现写 · 扣平台积分", on: usageModeUsesAi(cap.usageMode), locked: false, run: connectAi },
                    { id: "time", title: "时间与行动点", desc: "按钮耗本局时间 / 行动点", on: usageModeNeedsGameCost(cap.usageMode), locked: adaptive, run: connectTime },
                    { id: "story", title: "推进剧情", desc: "操作写进当前剧情", on: cap.storyBridge, locked: adaptive, run: connectStory },
                    { id: "fields", title: "本局字段", desc: gameFields.length ? `已选 ${gameFields.length} 个，见下方` : "数值展示 / 按钮结算", on: usedMetrics.length > 0, locked: adaptive, run: applySelectedFields },
                  ].map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={!ai || c.locked}
                      onClick={c.run}
                      className="flex flex-col items-start rounded-[0.8rem] border px-2.5 py-2 text-left transition active:scale-[0.98] disabled:opacity-45"
                      style={{
                        borderColor: c.on ? `color-mix(in srgb, ${ACCENT} 45%, ${LINE})` : LINE,
                        background: c.on ? `color-mix(in srgb, ${ACCENT} 10%, ${CARD})` : CARD,
                      }}
                    >
                      <span className="flex w-full items-center justify-between gap-1 text-[12px] font-bold text-ink">
                        {c.title}
                        <span className="text-[10px] font-semibold" style={{ color: c.on ? ACCENT : INK_SOFT }}>
                          {c.locked ? "通用锁定" : c.on ? "已接入" : "接入"}
                        </span>
                      </span>
                      <span className="mt-0.5 text-[10.5px] leading-snug text-ink-soft">{c.desc}</span>
                    </button>
                  ))}
                </div>
                {adaptive ? (
                  <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-black/[0.04] px-2.5 py-2">
                    <p className="min-w-0 text-[11px] leading-snug text-ink-soft">想读写本局数值？改成本游戏专属。</p>
                    <button type="button" onClick={() => switchScope("script")} className="shrink-0 text-[11.5px] font-bold" style={{ color: ACCENT }}>
                      切到专属
                    </button>
                  </div>
                ) : (
                <>
                <p className="mt-2.5 text-[11px] font-bold text-ink-soft">
                  本局字段{scriptInspect.fieldPreview !== "无" ? ` · ${scriptInspect.fieldCount} 个可用` : ""}
                </p>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {worldFields.length ? worldFields.map((f) => {
                    const on = gameFields.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleField(f.id)}
                        className={`rounded-full border px-2.5 py-1 text-[11.5px] font-semibold transition active:scale-[0.98] ${
                          on ? "border-jade/40 bg-jade/12 text-ink" : "border-line bg-paper text-ink-soft"
                        }`}
                      >
                        {f.label || f.id.replace(/^c:/, "")}
                      </button>
                    );
                  }) : (
                    <p className="text-[11.5px] text-ink-soft">本局暂无已声明字段，可在下方手动补充。</p>
                  )}
                  {gameFields.filter((id) => !worldFields.some((f) => f.id === id)).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => toggleField(id)}
                      className="rounded-full border border-jade/40 bg-jade/12 px-2.5 py-1 text-[11.5px] font-semibold text-ink"
                    >
                      {fieldLabel(id)} ×
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <input
                    value={fieldInput}
                    onChange={(e) => setFieldInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addField(); } }}
                    placeholder="补充字段名，如 好气"
                    className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[12px] text-ink outline-none"
                  />
                  <button
                    type="button"
                    onClick={addField}
                    className="shrink-0 rounded-lg bg-black/[0.06] px-2.5 py-1.5 text-[11.5px] font-bold text-ink-soft"
                  >
                    添加
                  </button>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-[11px] text-ink-soft">
                    {gameFields.length
                      ? `已选 ${gameFields.length} 个：${gameFields.map(fieldLabel).join("、")}`
                      : "还没选字段"}
                  </p>
                  <button
                    type="button"
                    disabled={!ai}
                    onClick={applySelectedFields}
                    className="shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold text-white disabled:opacity-40"
                    style={{ background: ACCENT }}
                  >
                    按已选接入
                  </button>
                </div>
                </>
                )}
              </div>
            ) : null}

            {busy ? (
              <div
                className="flex items-center justify-between gap-2 px-0.5"
                data-kk-busy-chipbar="1"
              >
                <p className="min-w-0 truncate text-[11.5px] font-medium text-ink-soft">
                  {busyComposerCopy(stage)}
                </p>
                <button
                  type="button"
                  onClick={stopBusy}
                  aria-label="停止生成本轮"
                  className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold transition active:scale-95"
                  style={{ color: "#d33", background: "color-mix(in srgb, #d33 10%, transparent)" }}
                >
                  停止
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="flex gap-1.5 overflow-x-auto px-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                  {[
                    {
                      id: "fields",
                      label: adaptive ? "游戏 SDK · 通用" : gameFields.length ? `游戏 SDK · ${gameFields.length}` : "游戏 SDK",
                      run: () => {
                        setErr("");
                        setFieldsPanelOpen((v) => !v);
                      },
                      active: fieldsPanelOpen || gameFields.length > 0,
                    },
                    ...FIX_CHIPS.map((c) => ({ id: c.id, label: c.label, run: () => requestSend(c.prompt), active: false })),
                  ].map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      disabled={!ai}
                      onClick={chip.run}
                      className="shrink-0 rounded-full border px-2.5 py-1 text-[11.5px] font-medium leading-none transition active:scale-[0.98] disabled:opacity-40"
                      style={{
                        borderColor: chip.active
                          ? `color-mix(in srgb, ${ACCENT} 40%, ${LINE})`
                          : `color-mix(in srgb, var(--ink) 10%, ${LINE})`,
                        background: chip.active
                          ? `color-mix(in srgb, ${ACCENT} 10%, ${CARD})`
                          : `color-mix(in srgb, var(--ink) 2.5%, ${CARD})`,
                        color: chip.active ? ACCENT : undefined,
                      }}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div
              className="rounded-[1.2rem] px-2.5 py-2"
              style={{
                background: CARD,
                boxShadow: `0 0 0 1px color-mix(in srgb, var(--ink) 7%, ${LINE}), 0 8px 20px -16px color-mix(in srgb, var(--ink) 40%, transparent)`,
              }}
              data-kk-composer={busy ? "busy" : "idle"}
            >
              <div className="flex items-end gap-2">
                <label
                  className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-[1.15rem] font-medium text-ink-soft transition ${busy ? "pointer-events-none opacity-40" : "cursor-pointer hover:bg-black/[0.04]"}`}
                  title="上传参考图"
                >
                  +
                  <input
                    type="file"
                    accept="image/*"
                    hidden
                    disabled={busy || refBusy}
                    onChange={(e) => { void onPickRef(e.target.files?.[0]); e.target.value = ""; }}
                  />
                </label>
                <textarea
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (busy) return;
                    if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) {
                      e.preventDefault();
                      const picked = [...askPicked, askCustom.trim()].filter(Boolean).join("、");
                      requestSend(input.trim() || picked);
                    }
                  }}
                  disabled={!ai || busy}
                  rows={1}
                  placeholder={
                    busy
                      ? busyComposerCopy(stage)
                      : canSendPicked
                        ? "可再补充一句，或直接点发送…"
                        : ai
                          ? "告诉应用助手你想做什么…（⌘↵ 发送）"
                          : "登录后才能生成"
                  }
                  className="min-h-9 max-h-28 min-w-0 flex-1 resize-none bg-transparent py-2 text-[14.5px] leading-[1.45] text-ink outline-none placeholder:text-ink-soft/55 disabled:opacity-70"
                />
                <button
                  type="button"
                  disabled={busy || !ai || (!input.trim() && !canSendPicked && !askCustom.trim())}
                  aria-label={canSendPicked && !input.trim() ? "发送所选" : "发送"}
                  onClick={() => {
                    if (busy) return;
                    const picked = [...askPicked, askCustom.trim()].filter(Boolean).join("、");
                    requestSend(input.trim() || picked);
                  }}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-white transition active:scale-95 disabled:opacity-35"
                  style={{ background: ACCENT }}
                >
                  <IconSend width={16} height={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {studioView === "preview" || wide ? (
        <div
          className={`relative min-h-0 overflow-hidden bg-paper-2 ${wide ? "w-[44%] max-w-[440px] shrink-0 border-l" : "flex-1"}`}
          style={wide ? { borderColor: LINE } : undefined}
          data-kk-studio-preview="1"
          aria-label="应用实时预览"
        >
          {wide ? <LiveBadge spec={app.spec} className="absolute right-2 top-2 z-10" /> : null}
          <SandboxPreviewPane app={app} busy={busy} onBackToChat={() => setStudioView("chat")} />
        </div>
      ) : null}
      </div>
      )}
    </div>
  );
}

/** 功能注释：引导规划五步进度（做什么 → 给谁用 → 核心功能 → 页面 → 数据），可跳过直接搭 */
function PlanProgress({
  plan,
  current,
  disabled,
  onSkip,
}: {
  plan?: PlayerKkPlan;
  current: PlanStageId;
  disabled?: boolean;
  onSkip: () => void;
}) {
  const idx = planStageIndex(current);
  const lastDone = [...PLAN_STAGES].reverse().find((st) => String(plan?.[st.id] || "").trim());
  return (
    <div
      className="rounded-[1rem] border px-3 py-2.5"
      style={{ borderColor: `color-mix(in srgb, ${ACCENT} 20%, ${LINE})`, background: CARD }}
      data-kk-plan-progress="1"
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[12px] font-bold text-ink">理清思路 · 第 {idx + 1}/5 步</p>
        <button type="button" disabled={disabled} onClick={onSkip} className="text-[11px] font-bold disabled:opacity-40" style={{ color: ACCENT }}>
          跳过，直接搭
        </button>
      </div>
      <ol className="mt-2 flex items-start gap-1">
        {PLAN_STAGES.map((st) => {
          const done = !!String(plan?.[st.id] || "").trim();
          const cur = st.id === current;
          return (
            <li key={st.id} className="flex min-w-0 flex-1 flex-col gap-1" title={done ? String(plan?.[st.id]) : st.ask}>
              <span
                className="h-[4px] rounded-full"
                style={{
                  background: done ? ACCENT : cur ? `color-mix(in srgb, ${ACCENT} 45%, transparent)` : "color-mix(in srgb, var(--ink) 10%, transparent)",
                }}
              />
              <span className={`truncate text-[10.5px] ${cur ? "font-bold text-ink" : done ? "text-ink" : "text-ink-soft"}`}>{st.label}</span>
            </li>
          );
        })}
      </ol>
      {lastDone ? (
        <p className="mt-1.5 truncate text-[11px] text-ink-soft">
          {lastDone.label}：{String(plan?.[lastDone.id])}
        </p>
      ) : null}
    </div>
  );
}

/** 功能注释：实时角标——配置一变就闪「已更新」 */
function LiveBadge({ spec, className = "" }: { spec: unknown; className?: string }) {
  const [pulse, setPulse] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setPulse(true);
    const t = window.setTimeout(() => setPulse(false), 1600);
    return () => window.clearTimeout(t);
  }, [spec]);
  return (
    <span
      className={`pointer-events-none inline-flex items-center gap-1 rounded-full px-1.5 py-0.5 text-[9.5px] font-bold leading-none text-white transition-colors ${className}`}
      style={{ background: pulse ? ACCENT : "rgba(0,0,0,.55)" }}
    >
      <span className={`h-1.5 w-1.5 rounded-full bg-white ${pulse ? "animate-pulse" : ""}`} aria-hidden />
      {pulse ? "已更新" : "实时"}
    </span>
  );
}

/** 功能注释：悬浮实时小窗——把完整运行器缩小渲染，点开进预览页签 */
function LivePip({ app, onOpen, onClose }: { app: PlayerKkApp; onOpen: () => void; onClose: () => void }) {
  const W = 375;
  const H = 720;
  const S = 0.3;
  return (
    <div className="absolute bottom-full right-3 z-10 mb-2" style={{ width: W * S, height: H * S }} data-kk-live-pip="1">
      <button
        type="button"
        onClick={onOpen}
        aria-label="打开完整预览"
        className="relative block h-full w-full overflow-hidden rounded-[14px] bg-paper-2 shadow-[0_12px_28px_-10px_rgba(0,0,0,.45)] ring-1 ring-black/10"
      >
        <div className="pointer-events-none absolute left-0 top-0 origin-top-left" style={{ width: W, height: H, transform: `scale(${S})` }} aria-hidden>
          <SandboxPreviewPane app={app} onBackToChat={() => {}} />
        </div>
        <LiveBadge spec={app.spec} className="absolute left-1.5 top-1.5" />
      </button>
      <button
        type="button"
        onClick={onClose}
        aria-label="收起实时预览"
        className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-black/70 text-[11px] leading-none text-white"
      >
        ×
      </button>
    </div>
  );
}

/** 功能注释：选项「标题：说明 / 标题 — 说明」拆开展示，对齐参考提问卡副文案 */
function splitAskOption(raw: string): { title: string; desc?: string } {
  const s = String(raw || "").trim();
  if (!s) return { title: "" };
  const m = s.match(/^(.{1,28}?)(?:\s*[：:—－-]\s+|\s+[—－]\s+)(.+)$/);
  if (m) {
    const title = m[1].trim();
    const desc = m[2].trim();
    if (title && desc && desc.length >= 2) return { title, desc };
  }
  return { title: s };
}

/** 功能注释：提问卡——整行选项 + 自定义 + 确认，对齐参考「提问」浅蓝卡 */
function AskQuestionCard({
  stage,
  question,
  options,
  multiSelect,
  picked,
  custom,
  disabled,
  onToggle,
  onCustom,
  onConfirm,
}: {
  stage?: PlanStageId;
  question: string;
  options: string[];
  multiSelect: boolean;
  picked: string[];
  custom: string;
  disabled?: boolean;
  onToggle: (opt: string) => void;
  onCustom: (v: string) => void;
  onConfirm: () => void;
}) {
  const canConfirm = !!(picked.length || custom.trim());
  return (
    <div
      className="w-full max-w-[96%] self-start overflow-hidden rounded-[1.1rem] border px-3.5 py-3"
      style={{
        borderColor: `color-mix(in srgb, ${ACCENT} 18%, ${LINE})`,
        background: `color-mix(in srgb, ${ACCENT} 8%, ${CARD})`,
      }}
      data-kk-ask-card="1"
    >
      <div className="flex items-center gap-1.5 text-[11.5px] font-bold" style={{ color: ACCENT }}>
        <span
          className="grid place-items-center rounded-full text-[10px] font-black text-white"
          style={{ background: ACCENT, width: 18, height: 18 }}
          aria-hidden
        >
          ?
        </span>
        {stage ? `第 ${planStageIndex(stage) + 1}/5 步 · ${planStageLabel(stage)}` : "提问"}
      </div>
      <p className="mt-2 text-[13px] font-semibold leading-[1.45] text-ink">
        {question}
        {multiSelect && !/可多选/.test(question) ? (
          <span className="ml-1 font-medium text-ink-soft">（可多选）</span>
        ) : null}
      </p>

      <div className="mt-2.5 space-y-2">
        {options.map((opt) => {
          const on = picked.includes(opt);
          const { title, desc } = splitAskOption(opt);
          return (
            <button
              key={opt}
              type="button"
              disabled={disabled}
              onClick={() => onToggle(opt)}
              className="flex w-full items-start gap-2.5 rounded-[0.9rem] border px-3 py-2.5 text-left transition active:scale-[0.99] disabled:opacity-40"
              style={
                on
                  ? {
                      borderColor: `color-mix(in srgb, ${ACCENT} 45%, transparent)`,
                      background: `color-mix(in srgb, ${ACCENT} 14%, #fff)`,
                      boxShadow: `0 0 0 1px color-mix(in srgb, ${ACCENT} 20%, transparent)`,
                    }
                  : {
                      borderColor: `color-mix(in srgb, var(--ink) 8%, ${LINE})`,
                      background: `color-mix(in srgb, #fff 70%, ${CARD})`,
                    }
              }
            >
              <span
                className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full border-2 text-[8px] font-black leading-none"
                style={
                  on
                    ? { borderColor: ACCENT, background: ACCENT, color: "#fff" }
                    : { borderColor: `color-mix(in srgb, var(--ink) 18%, ${LINE})`, background: "transparent", color: "transparent" }
                }
                aria-hidden
              >
                {on && multiSelect ? <IconCheck size={12} /> : null}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[12.5px] font-semibold leading-snug text-ink">{title}</span>
                {desc ? (
                  <span className="mt-0.5 block text-[11px] leading-snug text-ink-soft">{desc}</span>
                ) : null}
              </span>
            </button>
          );
        })}
      </div>

      <div
        className="mt-2.5 flex items-center gap-1.5 rounded-[0.85rem] border px-3 py-2"
        style={{
          borderColor: `color-mix(in srgb, var(--ink) 8%, ${LINE})`,
          background: `color-mix(in srgb, #fff 75%, ${CARD})`,
        }}
      >
        <span className="shrink-0 text-[12px] font-semibold text-ink-soft">自定义：</span>
        <input
          value={custom}
          onChange={(e) => onCustom(e.target.value)}
          disabled={disabled}
          placeholder="输入你的想法…"
          className="min-w-0 flex-1 bg-transparent text-[12.5px] text-ink outline-none placeholder:text-ink-soft/55 disabled:opacity-40"
        />
      </div>

      <button
        type="button"
        disabled={disabled || !canConfirm}
        onClick={onConfirm}
        className="mt-3 w-full rounded-full px-3.5 py-2 text-[13px] font-bold text-white transition active:scale-[0.99] disabled:opacity-35"
        style={{ background: ACCENT }}
      >
        确认
      </button>
    </div>
  );
}

/** 功能注释：展示前洗掉工具英文名，以及「做软件思维」技术清单（给模型用，不给玩家看） */
function scrubThinkForPlayer(raw: string): string {
  return String(raw || "")
    .replace(/\bapply_phone_app_edit\b/g, "改写应用草稿和页面")
    .replace(/\bask_creator\b/g, "向你确认选项")
    .replace(/^工具步骤：\s*/m, "我准备这样做：\n")
    .replace(/【做软件思维[^\n]*】\s*\n?(?:\d+\.\s[^\n]*\n?)*/g, "")
    .replace(/(?:^|\n)(?:\d+\.\s*(?:产品定位|信息架构|数据|交互闭环|自检)[^\n]*)+/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** 功能注释：深度思考仅生成中展示；正文优先展示模型思维链，不做假步骤清单 */
function ThinkPanel({
  text,
  live,
  seconds,
  stage,
  onStop,
}: {
  text: string;
  live?: boolean;
  seconds?: number;
  stage?: string;
  /** 功能注释：底栏忙态已隐藏，停止钮挂在思考面板标题行 */
  onStop?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const shown = scrubThinkForPlayer(text);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (live) setOpen(true);
  }, [live, text, stage]);
  useEffect(() => {
    if (!open || !shown || !bodyRef.current) return;
    bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
  }, [open, shown]);
  // 功能注释：非 live 不渲染（历史回合一律不挂思考面板）
  if (!live) return null;
  if (!shown && !onStop) return null;
  const secs = typeof seconds === "number" && seconds > 0 ? seconds : undefined;
  const title = secs != null ? `深度思考中… ${secs}s` : "深度思考中…";
  return (
    <div
      className="max-w-[96%] overflow-hidden rounded-2xl text-[12px] shadow-[0_8px_20px_-14px_rgba(0,0,0,0.28)]"
      style={{
        background: `linear-gradient(180deg, color-mix(in srgb, var(--ink) 6%, ${CARD}), color-mix(in srgb, var(--ink) 3%, ${CARD}))`,
        color: INK_SOFT,
        border: `1px solid color-mix(in srgb, var(--ink) 8%, ${LINE})`,
      }}
      data-kk-think-panel="1"
    >
      <div className="flex items-center gap-1.5 px-3 py-2">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="flex min-w-0 flex-1 items-center gap-2 text-left"
        >
          <span
            className="inline-block h-1.5 w-1.5 shrink-0 animate-pulse rounded-full"
            style={{ background: ACCENT }}
            aria-hidden
          />
          <span className="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink">
            {title}
            {stage ? <span className="font-medium text-ink-soft"> · {stage}</span> : null}
          </span>
          <span className="shrink-0 text-[11.5px] font-medium text-ink-soft">
            {open ? "收起" : "展开"}
          </span>
        </button>
        {onStop ? (
          <button
            type="button"
            onClick={onStop}
            aria-label="停止生成本轮"
            className="shrink-0 rounded-full px-2.5 py-1 text-[11.5px] font-bold transition active:scale-95"
            style={{ color: "#d33", background: "color-mix(in srgb, #d33 10%, transparent)" }}
          >
            停止
          </button>
        ) : null}
      </div>
      {open ? (
        <div
          ref={bodyRef}
          className="max-h-52 overflow-y-auto border-t px-3 py-2.5"
          style={{ borderColor: `color-mix(in srgb, var(--ink) 7%, transparent)` }}
        >
          {shown ? (
            <pre className="whitespace-pre-wrap font-sans leading-relaxed text-[12px] text-ink">{shown}</pre>
          ) : (
            <p className="animate-pulse text-[12px] text-ink-soft">正在思考…</p>
          )}
        </div>
      ) : null}
    </div>
  );
}

/** 功能注释：起步壳（未命名+介绍文字）一律当空；聊过天也不要把模板误当成成品预览 */
function isKkPreviewEmpty(app: PlayerKkApp): boolean {
  if (!app.spec.pages.length) return true;
  // 功能注释：与 isPhoneAppDraftSparse 对齐——有无对话都不影响「还是不是起步模板」
  return isPhoneAppDraftSparse(playerKkToDraft(app));
}

/** 功能注释：预览页签内嵌运行器；空态提示「暂无应用」，有内容才跑 KkAppView */
function SandboxPreviewPane({
  app,
  busy,
  onBackToChat,
}: {
  app: PlayerKkApp;
  busy?: boolean;
  onBackToChat: () => void;
}) {
  const [box, setBox] = useState<KkSandbox>(() => kkSandboxInit(app.spec));
  const [runs, setRuns] = useState<Record<string, number>>({});
  useEffect(() => {
    setBox(kkSandboxInit(app.spec));
    setRuns({});
  }, [app.spec, app.id]);

  const rt: KkAppRuntime = useMemo(() => ({
    ready: true,
    day: box.day,
    read: (m) => kkSandboxRead(box, m),
    condsOk: (conds) => !conds?.length || conds.every((c) => kkSandboxCond(c, box)),
    lastRun: (id) => runs[id] ?? 0,
    apLeft: () => box.ap,
    apply: (a, id) => {
      const apCost = Math.max(0, Math.floor(Number(a.apCost) || 0));
      if (apCost > 0 && box.ap < apCost) return [];
      let nextBox = box;
      const changes: string[] = [];
      if (apCost > 0) {
        nextBox = { ...box, ap: Math.max(0, box.ap - apCost) };
        changes.push(`行动点 -${apCost}`);
      }
      const settled = kkSandboxApply(a.effects ?? [], nextBox);
      nextBox = settled.next;
      changes.push(...settled.changes);
      setBox(nextBox);
      if (a.once || a.cooldownDays || a.storyBridge || apCost > 0 || a.timeMin) {
        setRuns((r) => ({ ...r, [id]: box.day + 1 }));
      }
      return changes;
    },
  }), [box, runs]);

  if (isKkPreviewEmpty(app)) {
    const chatting = app.turns.some((t) => t.role === "user");
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center" data-kk-preview-empty="1">
        <p className="text-[15px] font-bold text-ink">
          {busy ? "正在生成页面…" : chatting ? "还在构思，没有成品" : "暂无应用"}
        </p>
        <p className="text-[12.5px] leading-relaxed text-ink-soft">
          {busy
            ? "助手还在写页面，写成后这里会自动变成可点预览。"
            : chatting
              ? "现在还是占位内容，应用还没做好。回到「对话」把选项答完，等助手写好后再来预览。"
              : "还没有可预览的内容。先回「对话」说一句你想做什么，生成后再来看。"}
        </p>
        <button type="button" onClick={onBackToChat} className="mt-2 rounded-full px-4 py-1.5 text-[12.5px] font-bold text-white" style={{ background: ACCENT }}>
          去对话
        </button>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-0">
      <KkAppView name={app.name} spec={app.spec} rt={rt} onBack={onBackToChat} />
    </div>
  );
}

export function AppGlyph({ a, size }: { a: PlayerKkApp; size: number }) {
  const col = /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : "#c9ccd3";
  if (a.icon) return <img src={a.icon} alt="" className="shrink-0 rounded-[22%] object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-[22%] font-bold text-white" style={{ width: size, height: size, background: col, fontSize: size * 0.42 }}>
      {(a.name || "?").charAt(0)}
    </span>
  );
}

/** 功能注释：只挂在商店 App 列表；今天页不再夹「自己做的应用」中间卡 */
export function KkPlayerApps({
  installed,
  onInstall,
  onOpenHome,
}: {
  installed?: Set<string>;
  onInstall?: (id: string) => void;
  onOpenHome?: (id: string) => void;
}) {
  const worldId = useCurrentWorldId();
  const apps = usePlayerKkApps().filter((a) => (a.status === "listed" || !!a.publishedSpec) && playerKkFitsWorld(a, worldId));
  if (!apps.length) return null;
  const action = (a: PlayerKkApp) => {
    if (installed?.has(a.id) && onOpenHome) onOpenHome(a.id);
    else if (!installed?.has(a.id) && onInstall) onInstall(a.id);
  };
  const pill = (id: string) => (installed?.has(id) ? "打开" : onInstall ? "获取" : "打开");
  return (
    <>
      <p className="px-4 pb-0 pt-4 text-[18px] font-bold text-ink">本局制作</p>
      <p className="px-4 text-[12.5px] text-ink-soft">在游玩中做的应用，过审上架后可获取到主屏；专属应用只在本作品出现</p>
      {/* 功能注释：行样式跟商店 App 列表 Row 同一套 px-4 / 58 图标，不另开边距 */}
      <div className="divide-y divide-black/[0.06]">
        {apps.map((a) => (
          <div key={a.id} className="flex items-center gap-3 px-4 py-2.5">
            <AppGlyph a={a} size={58} />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-[15px] font-semibold text-ink">
                <span className="min-w-0 truncate">{livePlayerKkName(a)}</span>
                <ScopeBadge a={a} />
              </p>
              <p className="truncate text-[12.5px] text-ink-soft">
                {livePlayerKkSummary(a) || "本局游戏内制作的 kkapp"}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-ink-soft/80">
                {originLine(a)}{a.version ? ` · v${a.version}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => action(a)} className="shrink-0 whitespace-nowrap rounded-full bg-[#e9e9ef] px-5 py-1.5 text-[13px] font-bold text-[#0a84ff]">{pill(a.id)}</button>
          </div>
        ))}
      </div>
    </>
  );
}
