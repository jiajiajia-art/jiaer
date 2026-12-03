/**
 * 引导式规划 + 结构化方案：
 * - 对话分五步问清：做什么 → 给谁用 → 核心功能 → 页面 → 数据（每步一张提问卡，答案逐步写进 plan）；
 * - 方案页把 plan 与实际生成的 kkapp 配置合成「需求 / 功能模块 / 页面结构 / 数据模型」，可导出 JSON 或 skill 配置。
 * 页面结构与数据模型从配置里实时推导，所以对话改需求 → 预览 → 方案三处始终一致。
 */
import type { KkAppAction, KkAppBlock, KkAppSpec } from "../../../mods/kkmod/phoneApp";
import { ASK_CREATOR_TOOL_NAME } from "../../../lib/creatorAssistantSpeech";

export type PlanStageId = "goal" | "audience" | "features" | "pages" | "data";

export const PLAN_STAGES: readonly { id: PlanStageId; label: string; ask: string; multi: boolean }[] = [
  { id: "goal", label: "做什么", ask: "这个应用要解决什么、打开后 10 秒内要做成哪件事", multi: false },
  { id: "audience", label: "给谁用", ask: "谁会用（玩家自己 / 某个角色 / 一群人），在什么场景下打开", multi: false },
  { id: "features", label: "核心功能", ask: "3~5 个核心功能，每个写成「点什么 → 得到什么」", multi: true },
  { id: "pages", label: "页面", ask: "需要哪几页、底栏怎么分、哪些是点进去的详情页，以及整体版式气质", multi: true },
  { id: "data", label: "数据", ask: "要记下 / 展示哪些数据（本地记录、本局游戏字段、平台 AI 现写），以及用量怎么接", multi: true },
];

export type PlayerKkPlan = Partial<Record<PlanStageId, string>> & {
  /** 功能注释：玩家点「跳过，直接搭」——剩余阶段交给助手按常见做法决定 */
  skipped?: boolean;
};

export const planStageIndex = (id: PlanStageId) => PLAN_STAGES.findIndex((s) => s.id === id);
export const planStageLabel = (id?: PlanStageId) => PLAN_STAGES.find((s) => s.id === id)?.label ?? "";

/** 功能注释：下一步要问的阶段；全部答完或已跳过返回 null */
export function nextPlanStage(plan?: PlayerKkPlan | null): PlanStageId | null {
  if (plan?.skipped) return null;
  for (const s of PLAN_STAGES) if (!String(plan?.[s.id] || "").trim()) return s.id;
  return null;
}

const clip = (s: string, n = 80) => (s.length > n ? `${s.slice(0, n)}…` : s);

function answeredLines(plan: PlayerKkPlan): string {
  const rows = PLAN_STAGES.filter((s) => String(plan[s.id] || "").trim()).map((s) => `${s.label}=${clip(String(plan[s.id]).trim())}`);
  return rows.length ? rows.join("；") : "（还没有）";
}

/** 功能注释：本轮只问一个阶段——提示词明确告诉模型问哪一步、选项要贴着前面回答 */
export function planAskLine(
  stage: PlanStageId,
  plan: PlayerKkPlan,
  opts: { usageOpts: string; adaptive: boolean; fieldsHint?: string },
): string {
  const meta = PLAN_STAGES[planStageIndex(stage)];
  const n = planStageIndex(stage) + 1;
  const extra =
    stage === "data"
      ? `options 里必须包含用量形态（${opts.usageOpts}），可写成「纯本地：…」「平台积分：…」等；${
        opts.adaptive ? "这是通用应用，禁止出现任何游戏字段选项。" : `可再给「接本局字段」选项${opts.fieldsHint ? `（本局有：${opts.fieldsHint}）` : ""}。`
      }`
      : stage === "pages"
        ? "选项写具体页面组合（如「首页时间线 + 详情页」「三个底栏：市集 / 收藏 / 我的」），并各配一句版式描述。"
        : stage === "features"
          ? "选项写成具体可点的功能（动词开头），不要写空泛形容词。"
          : "";
  return `【引导式规划·第 ${n}/5 步：${meta.label}】已确认：${answeredLines(plan)}。
本轮只问这一步——${meta.ask}。必须调用 ${ASK_CREATOR_TOOL_NAME}：question 一句话问清；options 给 3~5 个贴合前面回答、彼此差异明显的具体选项（写成「标题：说明」）；multiSelect=${meta.multi ? "true" : "false"}。${extra}
禁止改草稿；禁止一次问多个阶段；正文只留一句问话。`;
}

/** 功能注释：落地 / 修改时把已规划的需求一并给模型，保证按方案搭 */
export function planSummaryLine(plan?: PlayerKkPlan | null): string {
  if (!plan) return "";
  const rows = PLAN_STAGES.filter((s) => String(plan[s.id] || "").trim()).map((s) => `- ${s.label}：${String(plan[s.id]).trim()}`);
  if (!rows.length) return "";
  return `【需求方案·按此落地】\n${rows.join("\n")}${plan.skipped ? "\n- 其余未聊到的部分：按这类应用的常见做法决定。" : ""}`;
}

/* ——————————————— 结构化方案 ——————————————— */

export type StructuredPlan = {
  schema: "funloom.appPlan@1";
  name: string;
  summary: string;
  requirement: { goal: string; audience: string; scope: string; usage: string; design: string; notes: string };
  modules: { name: string; from: "对话" | "页面"; actions: string[] }[];
  pages: { id: string; title: string; tab?: string; home: boolean; blocks: string[]; links: string[] }[];
  dataModel: {
    gameFields: { id: string; label: string; readBy: string[]; writtenBy: string[] }[];
    localState: { key: string; rule: string; by: string }[];
    aiContent: { page: string; block: string; prompt: string }[];
    collections: { page: string; name: string; kind: string; count: number }[];
    notes: string;
  };
};

const splitList = (s?: string) =>
  String(s || "")
    .split(/[、，,；;\n]+/)
    .map((x) => x.replace(/^[-*·\d.\s]+/, "").trim())
    .filter(Boolean);

export function buildStructuredPlan(input: {
  name: string;
  summary: string;
  spec: KkAppSpec;
  plan?: PlayerKkPlan | null;
  scope: string;
  usage: string;
  design: string;
  fieldLabel: (id: string) => string;
}): StructuredPlan {
  const { spec, plan } = input;
  const fields = new Map<string, { readBy: Set<string>; writtenBy: Set<string> }>();
  const touch = (id: string) => {
    if (!fields.has(id)) fields.set(id, { readBy: new Set(), writtenBy: new Set() });
    return fields.get(id)!;
  };
  const localState: StructuredPlan["dataModel"]["localState"] = [];
  const aiContent: StructuredPlan["dataModel"]["aiContent"] = [];
  const collections: StructuredPlan["dataModel"]["collections"] = [];
  const pageModules: StructuredPlan["modules"] = [];

  const readAction = (a: KkAppAction | undefined, label: string, pageId: string, actionId: string, actions: string[]) => {
    if (!a) return;
    actions.push(label);
    for (const e of a.effects ?? []) if ("metric" in e) touch(e.metric).writtenBy.add(label);
    for (const c of a.when ?? []) if ("metric" in c) touch(c.metric).readBy.add(label);
    const rules = [
      a.once ? "整局一次" : "",
      a.cooldownDays ? `冷却 ${a.cooldownDays} 天` : "",
      a.apCost ? `扣行动点 ${a.apCost}` : "",
      a.timeMin ? `耗时 ${a.timeMin} 分钟` : "",
      a.storyBridge ? "写入剧情" : "",
    ].filter(Boolean);
    if (rules.length) localState.push({ key: `${pageId}.${actionId}`, rule: rules.join(" · "), by: label });
  };

  const describe = (b: KkAppBlock) => `${b.kind}${"display" in b && b.display ? `·${b.display}` : ""}`;

  const pages = spec.pages.map((p) => {
    const links = new Set<string>();
    const actions: string[] = [];
    for (const b of p.blocks) {
      if (b.kind === "stats") for (const x of b.items) touch(x.metric).readBy.add(`${p.title}·${x.label}`);
      if (b.kind === "buttons") {
        for (const x of b.items) {
          readAction(x.action, x.label, p.id, x.id, actions);
          if (x.action.go) links.add(x.action.go);
        }
      }
      if (b.kind === "list") {
        collections.push({ page: p.title, name: b.title || "列表", kind: `list${b.display ? `·${b.display}` : ""}`, count: b.items.length });
        for (const x of b.items) {
          if (x.action) readAction(x.action, x.title, p.id, x.id, actions);
          if (x.action?.go) links.add(x.action.go);
        }
      }
      if (b.kind === "feed") collections.push({ page: p.title, name: "动态", kind: `feed${b.display ? `·${b.display}` : ""}`, count: b.posts.length });
      if ((b.kind === "text" || b.kind === "list" || b.kind === "feed") && b.ai?.prompt) {
        aiContent.push({ page: p.title, block: b.kind, prompt: b.ai.prompt });
      }
      for (const m of JSON.stringify(b).matchAll(/\{(money|stress|energy|fame|reputation|works|c:[^}]+)\}/g)) touch(m[1]).readBy.add(`${p.title}·文案`);
    }
    if (p.tab || p.id === spec.home) pageModules.push({ name: p.tab || p.title, from: "页面", actions: Array.from(new Set(actions)).slice(0, 8) });
    return { id: p.id, title: p.title, ...(p.tab ? { tab: p.tab } : {}), home: p.id === spec.home, blocks: p.blocks.map(describe), links: [...links] };
  });

  const planModules = splitList(plan?.features).map((name) => ({ name, from: "对话" as const, actions: [] as string[] }));

  return {
    schema: "funloom.appPlan@1",
    name: input.name,
    summary: input.summary,
    requirement: {
      goal: String(plan?.goal || input.summary || "").trim(),
      audience: String(plan?.audience || "").trim(),
      scope: input.scope,
      usage: input.usage,
      design: input.design,
      notes: String(plan?.pages || "").trim(),
    },
    modules: [...planModules, ...pageModules],
    pages,
    dataModel: {
      gameFields: [...fields.entries()].map(([id, v]) => ({ id, label: input.fieldLabel(id), readBy: [...v.readBy], writtenBy: [...v.writtenBy] })),
      localState,
      aiContent,
      collections,
      notes: String(plan?.data || "").trim(),
    },
  };
}

/* ——————————————— 导出 ——————————————— */

export const planFileBase = (name: string) =>
  name.trim().toLowerCase().replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-").replace(/^-+|-+$/g, "") || "kkapp";

/** 功能注释：JSON 导出——方案 + 可直接装回的 kkapp 配置（FunloomAppSDK.install 可读） */
export function planToJson(sp: StructuredPlan, spec: KkAppSpec): string {
  return JSON.stringify({ ...sp, app: spec }, null, 2);
}

/** 功能注释：skill 配置——SKILL.md 形态（frontmatter + 方案 + 配置），可交给 Agent / SDK 复现或继续迭代 */
export function planToSkill(sp: StructuredPlan, spec: KkAppSpec): string {
  const r = sp.requirement;
  const bullet = (xs: string[]) => (xs.length ? xs.map((x) => `- ${x}`).join("\n") : "- （无）");
  const desc = `生成并维护 funloom 小手机应用「${sp.name}」：${r.goal || sp.summary || "按下方方案"}${r.audience ? `，面向${r.audience}` : ""}。`;
  const fence = "```";
  return [
    "---",
    `name: ${planFileBase(sp.name)}`,
    `description: ${desc.replace(/\n/g, " ")}`,
    "---",
    "",
    `# ${sp.name}`,
    "",
    sp.summary || r.goal,
    "",
    "## 需求",
    `- 做什么：${r.goal || "（未定）"}`,
    `- 给谁用：${r.audience || "（未定）"}`,
    `- 适用范围：${r.scope}`,
    `- 用量：${r.usage}`,
    `- 设计方向：${r.design}`,
    ...(r.notes ? [`- 页面设想：${r.notes}`] : []),
    "",
    "## 功能模块",
    bullet(sp.modules.map((m) => `${m.name}${m.actions.length ? `：${m.actions.join(" / ")}` : ""}（来自${m.from}）`)),
    "",
    "## 页面结构",
    bullet(sp.pages.map((p) => `${p.home ? "【首页】" : ""}${p.title}（id=${p.id}${p.tab ? `，底栏「${p.tab}」` : ""}）：${p.blocks.join(" → ") || "空"}${p.links.length ? `；跳转 → ${p.links.join("、")}` : ""}`)),
    "",
    "## 数据模型",
    "### 游戏字段",
    bullet(sp.dataModel.gameFields.map((f) => `${f.label}（${f.id}）读：${f.readBy.join("、") || "—"}；写：${f.writtenBy.join("、") || "—"}`)),
    "### 本地状态",
    bullet(sp.dataModel.localState.map((s) => `${s.key}：${s.rule}（${s.by}）`)),
    "### 平台 AI 现写",
    bullet(sp.dataModel.aiContent.map((a) => `${a.page} · ${a.block}：${a.prompt}`)),
    "### 内容集合",
    bullet(sp.dataModel.collections.map((c) => `${c.page} · ${c.name}（${c.kind}，${c.count} 条）`)),
    ...(sp.dataModel.notes ? ["", `备注：${sp.dataModel.notes}`] : []),
    "",
    "## 使用方式",
    "1. funloom 游戏内：`window.FunloomAppSDK.install(config)` 直接装回此应用；或 `FunloomAppSDK.openStudio({ prompt })` 在工坊里继续对话迭代。",
    `2. 修改时保持 kkapp@1 规范：积木只能是 header/text/notice/stats/list/feed/chat/buttons/divider；${r.scope === "通用" ? "通用应用禁止接入任何游戏字段" : "只用本作品已声明的字段"}。`,
    "",
    "## kkapp 配置",
    `${fence}json`,
    JSON.stringify(spec, null, 2),
    fence,
    "",
  ].join("\n");
}

export function downloadText(filename: string, text: string, mime = "application/json") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
