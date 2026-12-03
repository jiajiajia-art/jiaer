/**
 * 手机应用运行时：渲染 kkapp@1 配置应用（mods/kkmod/phoneApp.ts）。
 * KkAppView 只管界面；数值读写交给运行时适配器：
 *   - 游戏内（默认导出 KkAppRenderer）：引擎 applyEffectList 结算，一次性 / 冷却记在规则变量里随存档走；
 *   - 实时预览（KkAppPreviewHost）：沙盒适配器，不碰存档。
 * list/feed/text 可挂 ai.prompt：打开或点刷新时走平台 AI 按当前世界现写。
 */
import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useGame } from "../../store/gameCtx";
import { applyEffectList, evalFixedCond, metricVal } from "../../game/fixedEvents";
import { tripPoints } from "../../game/mud";
import { logAct } from "../../game/phoneLink";
import { complete, isConfigured } from "../../lib/ai";
import { loadConfig } from "../../lib/store";
import { worldContext } from "./studio/live";
import type { AIConfig, FixedCond, FixedEffect } from "../../lib/types";
import type { GameState as SimState } from "../../game/logic";
import type { KkAppAction, KkAppBlock, KkAppCond, KkAppCorner, KkAppFont, KkAppItem, KkAppMood, KkAppPost, KkAppSpec } from "../../mods/kkmod/phoneApp";
import { stripRedundantPageChrome } from "../../mods/kkmod/phoneApp";
import { TopBar, BottomTabs } from "./shared";
import { resolveKkTabIcon } from "./tabIcons";

/** 列表无配图时按条目生成封面渐变；色板拉开，避免条条都像同一块蓝黄书脊 */
const COVER_TONES = [
  ["#3b2f63", "#c06c84"], ["#1f4e5f", "#7fb7be"], ["#5b2333", "#f7a072"],
  ["#2d3142", "#bfc0c0"], ["#355c3a", "#d6c880"], ["#6b3e75", "#f3c4d6"],
  ["#7a4e2d", "#e8c07a"], ["#243b6b", "#8faadc"], ["#4a3728", "#d4a574"],
  ["#1a3a3e", "#7dbeb8"], ["#5c2a4a", "#e8a0bf"], ["#2f3e46", "#84a98c"],
];
const hashSeed = (seed: string) => {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return h;
};
const listCover = (seed: string, accent: string, mood?: KkAppMood) => {
  const h = hashSeed(seed);
  const [a, b] = COVER_TONES[h % COVER_TONES.length];
  // 功能注释：paper/ink 才偏书脊感；其它 mood 少掺 accent，色差更明显
  if (mood === "paper" || mood === "ink") return `linear-gradient(160deg, ${a}, ${accent}99 48%, ${b})`;
  if (mood === "candy") return `linear-gradient(135deg, ${b}, ${a})`;
  return `linear-gradient(145deg, ${a} 0%, ${b} 100%)`;
};

/** 功能注释：旧草稿没写 mood 时按 accent 色相粗分，避免一律紫灰底 */
const inferMood = (accent: string | undefined, dark?: boolean): KkAppMood | undefined => {
  if (dark) return "night";
  const hex = String(accent || "").trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) return undefined;
  let r = 0, g = 0, b = 0;
  const h = m[1];
  if (h.length === 3) {
    r = parseInt(h[0] + h[0], 16); g = parseInt(h[1] + h[1], 16); b = parseInt(h[2] + h[2], 16);
  } else {
    r = parseInt(h.slice(0, 2), 16); g = parseInt(h.slice(2, 4), 16); b = parseInt(h.slice(4, 6), 16);
  }
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 510;
  if (l < 0.28) return "night";
  let hue = 0;
  if (max !== min) {
    const d = max - min;
    if (max === r) hue = ((g - b) / d + (g < b ? 6 : 0)) * 60;
    else if (max === g) hue = ((b - r) / d + 2) * 60;
    else hue = ((r - g) / d + 4) * 60;
  }
  if (hue >= 20 && hue < 70) return "paper";
  if (hue >= 70 && hue < 170) return "ink";
  if (hue >= 300 || hue < 20) return "candy";
  return "clean";
};

const moodShell = (mood: KkAppMood | undefined, dark: boolean, accent: string) => {
  if (mood === "terminal") return {
    background: "radial-gradient(120% 60% at 50% 0%, #0f2416 0%, #070b08 70%)",
    card: "bg-[#0d1a11] ring-1 ring-inset ring-[#1f3a26]", soft: "text-[#6f9d7a]", hair: "divide-[#1f3a26]", btnRadius: "rounded-[3px]", ink: "#c8f7d0",
  };
  if (dark || mood === "night") return { background: "#111", card: "bg-white/[0.07]", soft: "text-white/55", hair: "divide-white/10", btnRadius: "rounded-xl", ink: "#fff" };
  if (mood === "paper") return {
    background: `linear-gradient(180deg, #f3efe6 0%, #efe8da 42%, #e8e0d0 100%)`,
    card: "bg-[#fffaf0]/92", soft: "text-black/45", hair: "divide-[#d9cfc0]", btnRadius: "rounded-lg", ink: "#2b2418",
  };
  if (mood === "ink") return {
    background: `linear-gradient(180deg, #e8ecef 0%, #dde3e8 40%, #d2dae2 100%)`,
    card: "bg-white/90", soft: "text-black/45", hair: "divide-black/[0.07]", btnRadius: "rounded-md", ink: "#1c2630",
  };
  if (mood === "candy") return {
    background: `linear-gradient(180deg, ${accent}22 0%, #fff5f8 38%, #f7f2ff 100%)`,
    card: "bg-white/85", soft: "text-black/45", hair: "divide-black/[0.05]", btnRadius: "rounded-full", ink: "#2a1a24",
  };
  if (mood === "sunset") return {
    background: "linear-gradient(170deg, #ffe9d9 0%, #ffd9c7 38%, #f6cfe0 100%)",
    card: "bg-white/75 backdrop-blur-sm", soft: "text-[#7a4a3c]/70", hair: "divide-[#efc4ae]", btnRadius: "rounded-full", ink: "#3d1f17",
  };
  if (mood === "forest") return {
    background: "linear-gradient(180deg, #eef3e8 0%, #e1eadb 50%, #d5e2cd 100%)",
    card: "bg-[#fbfdf7]/90", soft: "text-[#4d5e45]/75", hair: "divide-[#cfdcc4]", btnRadius: "rounded-xl", ink: "#1f2b1a",
  };
  if (mood === "mono") return {
    background: "#f6f6f4",
    card: "bg-white ring-1 ring-inset ring-black", soft: "text-black/55", hair: "divide-black", btnRadius: "rounded-none", ink: "#0a0a0a",
  };
  if (mood === "clean") return {
    background: `linear-gradient(180deg, #f5f7fa 0%, #eef1f6 50%, #e8ecf2 100%)`,
    card: "bg-white/95", soft: "text-black/40", hair: "divide-black/[0.05]", btnRadius: "rounded-xl", ink: "#181818",
  };
  return {
    background: `linear-gradient(180deg, ${accent}14 0%, #f2f2f7 42%, #eef0f5 100%)`,
    card: "bg-white/80", soft: "text-black/45", hair: "divide-black/[0.05]", btnRadius: "rounded-full", ink: "#181818",
  };
};

/** 功能注释：圆角档位压过 mood 默认；未写 corner 时沿用旧观感 */
const cornerKit = (corner: KkAppCorner | undefined, moodBtn: string) => {
  if (corner === "sharp") return { box: "rounded-[4px]", tile: "rounded-[3px]", btn: "rounded-[4px]" };
  if (corner === "soft") return { box: "rounded-xl", tile: "rounded-lg", btn: "rounded-lg" };
  if (corner === "round") return { box: "rounded-[24px]", tile: "rounded-[18px]", btn: "rounded-full" };
  return { box: "rounded-[20px]", tile: "rounded-2xl", btn: moodBtn };
};

const FONT_STACK: Record<KkAppFont, string> = {
  sans: '-apple-system, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif',
  serif: '"Noto Serif SC", "Songti SC", "STSong", "SimSun", serif',
  mono: 'ui-monospace, "SF Mono", "JetBrains Mono", Menlo, Consolas, monospace',
  round: '"Nunito", "Varela Round", "PingFang SC", "Yuanti SC", sans-serif',
};

/** 功能注释：结算反馈拼 toast / 耗时 / 行动点 / 数值变化，避免只闪「已完成」 */
const settleToast = (a: KkAppAction, changes: string[]) => {
  const bits: string[] = [];
  if (a.toast?.trim()) bits.push(a.toast.trim());
  else if (a.storyBridge) bits.push("已融入剧情");
  for (const c of changes) if (c && !bits.includes(c)) bits.push(c);
  const timeMin = Math.max(0, Math.floor(Number(a.timeMin) || 0));
  if (timeMin > 0 && !bits.some((x) => /耗时|分钟/.test(x))) bits.push(`耗时 ${timeMin} 分钟`);
  if (!bits.length) return "已完成";
  return bits.slice(0, 4).join(" · ");
};

const toCond = (c: KkAppCond): FixedCond =>
  "metric" in c ? { kind: "metric", key: c.metric, op: c.op, value: c.value }
  : "flag" in c ? { kind: "flag", key: c.flag, op: c.op, value: c.value }
  : { kind: "rel", key: c.rel, op: c.op, value: c.value };

const condsOk = (conds: KkAppCond[] | undefined, s: SimState) => !conds?.length || conds.every((c) => evalFixedCond(toCond(c), s));

const toEffect = (e: NonNullable<KkAppAction["effects"]>[number]): FixedEffect =>
  "metric" in e ? { kind: "metric", key: e.metric, delta: e.delta }
  : "flag" in e ? { kind: "flag", key: e.flag, delta: e.delta, ...(e.set ? { set: true } : {}) }
  : { kind: "rel", key: e.rel, delta: e.delta };

/** 文案占位：{c:属性id} {money} {fame} … 显示当前值 */
const fill = (text: string, rt: KkAppRuntime) => (rt.ready ? text.replace(/\{(c:[a-z0-9_]+|money|stress|energy|fame|reputation|works)\}/gi, (_m, k: string) => String(Math.round(rt.read(k)))) : text);

const blockHasAi = (b: KkAppBlock): b is KkAppBlock & { ai: { prompt: string } } =>
  (b.kind === "text" || b.kind === "list" || b.kind === "feed") && !!b.ai?.prompt?.trim();

type AiFill = { text?: string; items?: KkAppItem[]; posts?: KkAppPost[] };

/** 运行时适配器：界面只通过它读数值、判条件、执行效果 */
export type KkAppRuntime = {
  ready: boolean;
  day: number;
  read: (metric: string) => number;
  condsOk: (conds: KkAppCond[] | undefined) => boolean;
  /** 上次执行日 + 1；0 = 从未执行 */
  lastRun: (actionId: string) => number;
  /** 当前剩余行动点；未提供则不拦截 apCost */
  apLeft?: () => number;
  /** 结算动作效果并记下执行日，返回变化描述 */
  apply: (action: KkAppAction, actionId: string, appName: string) => string[];
};

const DEFAULT_ACTION_MIN = 5;

/** 游戏内运行时：引擎结算并写存档 */
export default function KkAppRenderer({ appId, name, spec, onBack }: { appId: string; name: string; spec: KkAppSpec; onBack: () => void }) {
  const { game, commitGame, cfg } = useGame();
  const sim = game?.sim as SimState | undefined;
  const flagKey = (actionId: string) => `kkapp:${appId}:${actionId}`;
  const rt: KkAppRuntime = {
    ready: !!sim,
    day: sim?.day ?? 0,
    read: (m) => (sim ? metricVal(sim, m) : 0),
    condsOk: (conds) => !!sim && condsOk(conds, sim),
    lastRun: (id) => sim?.flags?.[flagKey(id)] ?? 0,
    apLeft: () => (sim ? tripPoints(sim) : 0),
    apply: (a, id, appName) => {
      if (!game || !sim) return [];
      const apCost = Math.max(0, Math.floor(Number(a.apCost) || 0));
      const timeMin = Math.max(0, Math.floor(Number(a.timeMin) || 0)) || DEFAULT_ACTION_MIN;
      let nextSim = sim;
      const changes: string[] = [];
      if (apCost > 0) {
        const left = tripPoints(sim);
        if (left < apCost) return [];
        nextSim = { ...sim, ap: Math.max(0, left - apCost) };
        changes.push(`行动点 -${apCost}`);
      }
      const effects: FixedEffect[] = (a.effects ?? []).map(toEffect);
      if (a.once || a.cooldownDays || a.storyBridge || apCost > 0 || a.timeMin) {
        effects.push({ kind: "flag", key: flagKey(id), delta: nextSim.day + 1, set: true });
      }
      const settled = applyEffectList(nextSim, effects);
      nextSim = settled.next;
      changes.push(...settled.changes);
      const logText = a.storyBridge
        ? (a.log || `在「${appName}」里把一条动态融入了剧情${changes.length ? `：${changes.join("、")}` : ""}`)
        : (a.log || `在「${appName}」里${changes.length ? `：${changes.join("、")}` : "操作了一次"}`);
      commitGame(logAct({ ...game, sim: nextSim }, { app: appName, text: logText, min: timeMin }));
      return changes;
    },
  };
  return <KkAppView name={name} spec={spec} onBack={onBack} rt={rt} worldHint={worldContext(game)} aiCfg={cfg} />;
}

export function KkAppView({
  name,
  spec,
  onBack,
  rt,
  worldHint = "",
  aiCfg,
}: {
  name: string;
  spec: KkAppSpec;
  onBack: () => void;
  rt: KkAppRuntime;
  worldHint?: string;
  aiCfg?: AIConfig;
}) {
  const [pageId, setPageId] = useState(spec.home);
  const [stack, setStack] = useState<string[]>([]);
  const [toast, setToast] = useState("");
  const [aiNonce, setAiNonce] = useState(0);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiMap, setAiMap] = useState<Record<string, AiFill>>({});
  const page = spec.pages.find((p) => p.id === pageId) ?? spec.pages[0];
  // 功能注释：顶栏已有页面名，渲染时剥掉重复 header / 气氛 notice，避免「每次都重复」
  const pageBlocks = useMemo(
    () => stripRedundantPageChrome(page?.blocks || [], page?.title || name, name),
    [page?.blocks, page?.title, name],
  );
  const tabs = spec.pages.filter((p) => p.tab).map((p) => ({
    id: p.id,
    label: p.tab!,
    icon: resolveKkTabIcon(p.tabIcon, p.tab, 20),
  }));
  const accent = spec.theme?.accent
    ?? (spec.theme?.mood === "paper" ? "#8b6914"
      : spec.theme?.mood === "ink" ? "#2f4a5c"
        : spec.theme?.mood === "candy" ? "#e85d75"
          : spec.theme?.mood === "sunset" ? "#e2583e"
            : spec.theme?.mood === "forest" ? "#3f7a4a"
              : spec.theme?.mood === "mono" ? "#111111"
                : spec.theme?.mood === "terminal" ? "#39d353"
                  : "#0a84ff");
  const mood = spec.theme?.mood ?? inferMood(spec.theme?.accent || accent, spec.theme?.dark);
  const dark = !!spec.theme?.dark || mood === "night" || mood === "terminal";
  const shell = moodShell(mood, dark, accent);
  const cfg = aiCfg ?? loadConfig();
  const aiBlocks = useMemo(() => pageBlocks.map((b, i) => ({ b, i })).filter((x) => blockHasAi(x.b)), [pageBlocks]);

  useEffect(() => {
    setAiMap({});
    setAiNonce(0);
  }, [pageId, spec]);

  useEffect(() => {
    if (!aiBlocks.length) return;
    let dead = false;
    const run = async () => {
      if (!isConfigured(cfg)) return;
      setAiBusy(true);
      const next: Record<string, AiFill> = {};
      for (const { b, i } of aiBlocks) {
        if (dead) return;
        const key = `${page.id}.${i}`;
        try {
          const prompt = b.ai!.prompt;
          const shape = b.kind === "text"
            ? "纯文本，200 字以内"
            : b.kind === "list"
              ? 'JSON 数组，每项 {"id","title","subtitle"?}，3~8 项'
              : 'JSON 数组，每项 {"id","author","text"}，2~6 项';
          const raw = await complete(cfg, [
            { role: "system", content: `你在为游戏世界小手机上的应用「${name}」生成真实内容。必须贴合下面世界，不要出现现实品牌或占位示例。\n${worldHint || "（暂无局内世界摘要，按应用主题合理编写）"}` },
            { role: "user", content: `为积木生成：${prompt}\n输出格式：${shape}。只输出内容本身。` },
          ], 60_000);
          if (dead) return;
          const t = raw.replace(/```(?:json)?/g, "").trim();
          if (b.kind === "text") {
            next[key] = { text: t.slice(0, 400) || b.text };
          } else if (b.kind === "list") {
            let items: KkAppItem[] = [];
            try {
              const j = JSON.parse(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1));
              if (Array.isArray(j)) {
                items = j.filter((x) => x && typeof x === "object").map((x, n) => {
                  const row = x as Record<string, unknown>;
                  return {
                    id: String(row.id || `ai${n + 1}`),
                    title: String(row.title || row.name || "").trim() || `条目${n + 1}`,
                    ...(row.subtitle ? { subtitle: String(row.subtitle) } : {}),
                  };
                });
              }
            } catch {
              items = t.split(/\n+/).map((line, n) => ({ id: `ai${n + 1}`, title: line.replace(/^[-*\d.、\s]+/, "").trim() })).filter((x) => x.title).slice(0, 8);
            }
            if (items.length) next[key] = { items };
          } else {
            let posts: KkAppPost[] = [];
            try {
              const j = JSON.parse(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1));
              if (Array.isArray(j)) {
                posts = j.filter((x) => x && typeof x === "object").map((x, n) => {
                  const row = x as Record<string, unknown>;
                  return {
                    id: String(row.id || `p${n + 1}`),
                    author: String(row.author || "匿名"),
                    text: String(row.text || "").trim(),
                  };
                }).filter((x) => x.text);
              }
            } catch {
              posts = t.split(/\n\n+/).map((chunk, n) => ({ id: `p${n + 1}`, author: name, text: chunk.trim() })).filter((x) => x.text).slice(0, 6);
            }
            if (posts.length) next[key] = { posts };
          }
        } catch {
          /* 保留旧内容 */
        }
      }
      if (!dead) {
        setAiMap(next);
        setAiBusy(false);
      }
    };
    void run();
    return () => { dead = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 仅页切换 / 手动刷新触发
  }, [page?.id, aiNonce, aiBlocks.length]);

  /** 空串 = 可执行；否则返回不可执行原因 */
  const blockedReason = (a: KkAppAction, actionId: string): string => {
    if (!rt.ready) return "需要先开局";
    const last = rt.lastRun(actionId);
    if (a.once && last > 0) return "已完成";
    if (a.cooldownDays && last > 0 && rt.day - (last - 1) < a.cooldownDays) return `${a.cooldownDays - (rt.day - (last - 1))} 天后可再次进行`;
    if (!rt.condsOk(a.when)) return a.lockedHint || "条件未满足";
    const apCost = Math.max(0, Math.floor(Number(a.apCost) || 0));
    if (apCost > 0 && rt.apLeft && rt.apLeft() < apCost) return `行动点不足（需要 ${apCost}）`;
    return "";
  };

  const flash = (t: string) => { setToast(t); window.setTimeout(() => setToast(""), 2200); };

  const isSettleAction = (a: KkAppAction) =>
    !!(a.effects?.length || a.once || a.cooldownDays || a.log || a.storyBridge || a.timeMin || a.apCost);

  const run = (a: KkAppAction, actionId: string) => {
    if (isSettleAction(a)) {
      const why = blockedReason(a, actionId);
      if (why) { flash(why); return; }
      const changes = rt.apply(a, actionId, name);
      if (a.apCost && a.apCost > 0 && !changes.length && rt.apLeft && rt.apLeft() < a.apCost) {
        flash(`行动点不足（需要 ${a.apCost}）`);
        return;
      }
      flash(settleToast(a, changes));
    } else if (a.toast) flash(a.toast);
    if (a.go && spec.pages.some((p) => p.id === a.go)) { setStack((s) => [...s, page.id]); setPageId(a.go); }
  };

  const back = () => {
    if (stack.length) { setPageId(stack[stack.length - 1]); setStack(stack.slice(0, -1)); return; }
    onBack();
  };

  const card = shell.card;
  const soft = shell.soft;
  const hair = shell.hair;
  const ck = cornerKit(spec.theme?.corner, shell.btnRadius);
  const btnRadius = ck.btn;
  const listChrome = mood === "clean" || mood === "mono" ? "dot" : mood === "candy" || mood === "sunset" ? "bar" : "spine";
  const isMono = mood === "mono";
  const isTerm = mood === "terminal";

  /** 功能注释：可点条目统一走这里；不可点时退回 div，避免空按钮 */
  const tap = (x: KkAppItem, className: string, children: ReactNode, key?: string) =>
    x.action ? (
      <button key={key ?? x.id} type="button" onClick={() => run(x.action!, `${page.id}.${x.id}`)} className={`${className} text-left transition active:scale-[0.98]`}>
        {children}
      </button>
    ) : (
      <div key={key ?? x.id} className={className}>{children}</div>
    );

  const itemWhy = (x: KkAppItem) => (x.action && isSettleAction(x.action) ? blockedReason(x.action, `${page.id}.${x.id}`) : "");
  const badgeEl = (x: KkAppItem) =>
    x.badge ? (
      <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold leading-none" style={{ background: accent, color: isTerm ? "#04110a" : "#fff" }}>
        {x.badge}
      </span>
    ) : null;
  const coverEl = (x: KkAppItem, title: string, cls: string, big = false) => (
    <span className={`relative block overflow-hidden ${cls}`} style={x.image ? undefined : { background: listCover(x.id + title, accent, mood) }}>
      {x.image ? (
        <img src={x.image} alt="" className="h-full w-full object-cover" />
      ) : (
        <span className={`absolute inset-0 grid place-items-center font-bold text-white/90 drop-shadow ${big ? "text-[28px]" : "text-[16px]"}`}>{title.slice(0, 1)}</span>
      )}
    </span>
  );

  const renderList = (b: Extract<KkAppBlock, { kind: "list" }>, items: KkAppItem[]) => {
    const display = b.display ?? "rows";
    if (display === "cards") {
      return (
        <div className="grid grid-cols-2 gap-2.5">
          {items.map((x) => {
            const title = fill(x.title, rt);
            const why = itemWhy(x);
            return tap(x, `flex flex-col overflow-hidden ${ck.box} ${card} shadow-[0_6px_18px_-12px_rgba(0,0,0,0.35)]`, (
              <>
                {coverEl(x, title, "h-24 w-full", true)}
                <span className="block px-2.5 pb-2.5 pt-2">
                  <span className="flex items-center gap-1"><b className="min-w-0 flex-1 truncate text-[13.5px]">{title}</b>{badgeEl(x)}</span>
                  {x.subtitle && <span className={`mt-0.5 line-clamp-2 block text-[11.5px] leading-snug ${soft}`}>{fill(x.subtitle, rt)}</span>}
                  {(x.meta || why) && <span className={`mt-1 block truncate text-[11px] font-semibold ${why ? "text-[#ff9f0a]" : ""}`} style={why ? undefined : { color: accent }}>{why || fill(x.meta!, rt)}</span>}
                </span>
              </>
            ));
          })}
        </div>
      );
    }
    if (display === "carousel") {
      return (
        <div className="-mx-3 flex snap-x gap-2.5 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {items.map((x) => {
            const title = fill(x.title, rt);
            return tap(x, `w-[64%] shrink-0 snap-start overflow-hidden ${ck.box} ${card} shadow-[0_8px_22px_-14px_rgba(0,0,0,0.4)]`, (
              <>
                {coverEl(x, title, "h-32 w-full", true)}
                <span className="block px-3 py-2.5">
                  <span className="flex items-center gap-1"><b className="min-w-0 flex-1 truncate text-[14.5px]">{title}</b>{badgeEl(x)}</span>
                  {x.subtitle && <span className={`mt-0.5 block truncate text-[12px] ${soft}`}>{fill(x.subtitle, rt)}</span>}
                  {x.meta && <span className="mt-1 block text-[12px] font-bold" style={{ color: accent }}>{fill(x.meta, rt)}</span>}
                </span>
              </>
            ));
          })}
        </div>
      );
    }
    if (display === "grid") {
      return (
        <div className="grid grid-cols-4 gap-x-2 gap-y-3">
          {items.map((x) => {
            const title = fill(x.title, rt);
            return tap(x, "flex flex-col items-center gap-1.5", (
              <>
                {coverEl(x, title, `h-[52px] w-[52px] ${ck.tile} shadow-[0_4px_10px_-6px_rgba(0,0,0,0.4)]`)}
                <span className="w-full truncate text-center text-[11.5px] font-medium">{title}</span>
              </>
            ));
          })}
        </div>
      );
    }
    if (display === "chips") {
      return (
        <div className="flex flex-wrap gap-1.5">
          {items.map((x) => {
            const title = fill(x.title, rt);
            const why = itemWhy(x);
            return tap(x, `inline-flex items-center gap-1 ${ck.btn === "rounded-full" || !spec.theme?.corner ? "rounded-full" : ck.btn} px-3 py-1.5 text-[13px] font-semibold ${card} ${why ? "opacity-45" : ""}`, (
              <>
                <span style={{ color: accent }}>{title}</span>
                {x.meta && <span className={`text-[11px] ${soft}`}>{fill(x.meta, rt)}</span>}
              </>
            ));
          })}
        </div>
      );
    }
    if (display === "timeline") {
      return (
        <div className="relative pl-5">
          <span className="absolute bottom-2 left-[7px] top-2 w-[2px] rounded-full" style={{ background: `${accent}33` }} />
          <div className="space-y-2.5">
            {items.map((x) => {
              const title = fill(x.title, rt);
              const why = itemWhy(x);
              return tap(x, "relative block w-full", (
                <>
                  <span className="absolute -left-[17px] top-3 h-[10px] w-[10px] rounded-full ring-[3px]" style={{ background: accent, ["--tw-ring-color" as string]: `${accent}26` } as CSSProperties} />
                  <span className={`block ${ck.box} ${card} px-3 py-2.5`}>
                    {x.meta && <span className={`block text-[11px] font-semibold tracking-wide ${soft}`}>{fill(x.meta, rt)}</span>}
                    <span className="flex items-center gap-1.5"><b className="min-w-0 flex-1 truncate text-[14px]">{title}</b>{badgeEl(x)}{x.action?.go && <span className={soft}>›</span>}</span>
                    {x.subtitle && <span className={`mt-0.5 block text-[12.5px] leading-snug ${soft}`}>{fill(x.subtitle, rt)}</span>}
                    {why && <span className="mt-0.5 block text-[11px] text-[#ff9f0a]">{why}</span>}
                  </span>
                </>
              ));
            })}
          </div>
        </div>
      );
    }
    if (display === "numbered") {
      return (
        <div className={`overflow-hidden ${ck.box} ${card} divide-y ${hair}`}>
          {items.map((x, n) => {
            const title = fill(x.title, rt);
            const why = itemWhy(x);
            return tap(x, "flex w-full items-center gap-3 px-3.5 py-3", (
              <>
                <span className="w-8 shrink-0 text-[22px] font-black tabular-nums leading-none" style={{ color: n < 3 ? accent : undefined, opacity: n < 3 ? 1 : 0.35 }}>
                  {String(n + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5"><b className="truncate text-[14.5px]">{title}</b>{badgeEl(x)}</span>
                  {x.subtitle && <span className={`mt-0.5 block truncate text-[12px] ${soft}`}>{fill(x.subtitle, rt)}</span>}
                  {why && <span className="mt-0.5 block text-[11px] text-[#ff9f0a]">{why}</span>}
                </span>
                {x.meta && <span className={`shrink-0 text-[12px] ${soft}`}>{fill(x.meta, rt)}</span>}
                {x.action?.go && <span className={`text-[18px] leading-none ${soft}`}>›</span>}
              </>
            ));
          })}
        </div>
      );
    }
    // rows（默认）
    return (
      <ul className={`overflow-hidden ${mood === "candy" ? "space-y-2 bg-transparent shadow-none" : `${ck.box} shadow-[0_4px_18px_-10px_rgba(0,0,0,0.22)] ${card} divide-y ${hair}`}`}>
        {items.map((x) => {
          const why = itemWhy(x);
          const title = fill(x.title, rt);
          const cover = x.image || listCover(x.id + title, accent, mood);
          const thumb = x.image ? (
            <img src={x.image} alt="" className="h-full w-full object-cover" />
          ) : listChrome === "dot" ? (
            <span className="grid h-full w-full place-items-center text-[15px] font-bold text-white">{title.slice(0, 1)}</span>
          ) : listChrome === "bar" ? null : (
            <>
              <span className="absolute inset-y-0 left-0 w-1 bg-black/15" />
              <span className="absolute inset-x-1.5 top-1.5 line-clamp-3 text-[9px] font-bold leading-tight text-white/95 drop-shadow">{title}</span>
            </>
          );
          return (
            <li key={x.id} className={mood === "candy" ? `overflow-hidden ${ck.tile} ${card}` : undefined}>
              {tap(x, "flex w-full items-center gap-3 px-3 py-3", (
                <>
                  <span
                    className={`relative shrink-0 overflow-hidden shadow-[1px_2px_6px_rgba(0,0,0,0.16)] ${listChrome === "dot" ? `h-10 w-10 ${isMono ? "rounded-none" : "rounded-full"}` : listChrome === "bar" ? "h-11 w-1.5 rounded-full" : "h-[3.25rem] w-11 rounded-[9px]"}`}
                    style={x.image ? undefined : listChrome === "dot" ? { background: accent } : { background: cover }}
                  >
                    {thumb}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-1.5"><b className="truncate text-[14.5px] tracking-tight">{title}</b>{badgeEl(x)}</span>
                    {x.subtitle && <span className={`mt-0.5 block truncate text-[12.5px] ${soft}`}>{fill(x.subtitle, rt)}</span>}
                    {why ? <span className="mt-0.5 block text-[11px] text-[#ff9f0a]">{why}</span> : null}
                  </span>
                  {x.meta && <span className={`shrink-0 text-[12px] ${soft}`}>{fill(x.meta, rt)}</span>}
                  {x.action?.go && <span className={`text-[18px] leading-none ${soft}`}>›</span>}
                </>
              ), `${x.id}-in`)}
            </li>
          );
        })}
      </ul>
    );
  };

  const renderBlock = (b: KkAppBlock, i: number) => {
    const ai = aiMap[`${page.id}.${i}`];
    switch (b.kind) {
      case "header": {
        const display = b.display ?? "banner";
        if (display === "minimal") {
          return (
            <div key={i} className="px-1 pb-1 pt-2">
              <span className="mb-2 block h-[3px] w-8 rounded-full" style={{ background: accent }} />
              <p className="text-[26px] font-black leading-[1.1] tracking-tight">{fill(b.title, rt)}</p>
              {b.subtitle && <p className={`mt-1.5 text-[13px] leading-snug ${soft}`}>{fill(b.subtitle, rt)}</p>}
            </div>
          );
        }
        if (display === "hero") {
          return (
            <div
              key={i}
              className={`relative flex min-h-[10rem] flex-col justify-end overflow-hidden ${ck.box} px-4 pb-4 pt-8 text-white shadow-[0_14px_30px_-16px_rgba(0,0,0,0.5)]`}
              style={{ background: b.cover ? undefined : `radial-gradient(120% 90% at 85% 0%, ${accent}cc 0%, ${accent} 45%, #1b1b22 130%)` }}
            >
              {b.cover && <img src={b.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />
              <p className="relative text-[27px] font-black leading-[1.08] tracking-tight">{fill(b.title, rt)}</p>
              {b.subtitle && <p className="relative mt-1.5 text-[13px] leading-snug text-white/85">{fill(b.subtitle, rt)}</p>}
            </div>
          );
        }
        if (display === "ticket") {
          return (
            <div key={i} className={`relative overflow-hidden ${ck.box} ${card} px-4 py-3.5`} style={{ boxShadow: `inset 0 0 0 1.5px ${accent}55` }}>
              <span className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full" style={{ background: shell.background.startsWith("#") ? shell.background : "#eee" }} />
              <span className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full" style={{ background: shell.background.startsWith("#") ? shell.background : "#eee" }} />
              <p className="text-[10.5px] font-bold uppercase tracking-[0.2em]" style={{ color: accent }}>No. {String(i + 1).padStart(3, "0")}</p>
              <p className="mt-1 border-b border-dashed pb-2 text-[19px] font-bold tracking-tight" style={{ borderColor: `${accent}55` }}>{fill(b.title, rt)}</p>
              {b.subtitle && <p className={`mt-2 text-[12.5px] leading-snug ${soft}`}>{fill(b.subtitle, rt)}</p>}
            </div>
          );
        }
        return (
          <div
            key={i}
            className={`relative overflow-hidden ${ck.box} shadow-[0_8px_24px_-12px_rgba(0,0,0,0.28)]`}
            style={b.cover ? undefined : { background: `linear-gradient(145deg, ${accent}33 0%, ${accent}14 48%, ${dark ? "#1c1c1e" : "#fff"} 100%)` }}
          >
            {b.cover && <img src={b.cover} alt="" className="absolute inset-0 h-full w-full object-cover" />}
            {b.cover && <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />}
            <div className={`relative px-4 pb-4 pt-5 ${b.cover ? "min-h-[7.5rem] text-white" : ""}`}>
              <p className="text-[20px] font-bold tracking-tight">{fill(b.title, rt)}</p>
              {b.subtitle && <p className={`mt-1 text-[13px] leading-snug ${b.cover ? "text-white/80" : soft}`}>{fill(b.subtitle, rt)}</p>}
            </div>
          </div>
        );
      }
      case "text": {
        if (rt.ready && !rt.condsOk(b.when)) return null;
        const text = fill(ai?.text || b.text, rt);
        const display = b.display ?? "body";
        if (display === "quote") {
          return (
            <blockquote key={i} className="border-l-[3px] py-1 pl-3.5 pr-1 text-[15px] leading-relaxed" style={{ borderColor: accent }}>
              <span className="whitespace-pre-wrap">{text}</span>
            </blockquote>
          );
        }
        if (display === "callout") {
          return (
            <div key={i} className={`flex gap-2.5 ${ck.tile} px-3.5 py-3`} style={{ background: `${accent}${isTerm ? "1f" : "14"}` }}>
              <span className="mt-[7px] h-2 w-2 shrink-0 rounded-full" style={{ background: accent }} />
              <p className="whitespace-pre-wrap text-[13.5px] leading-relaxed">{text}</p>
            </div>
          );
        }
        if (display === "big") {
          return <p key={i} className="whitespace-pre-wrap px-1 text-[22px] font-bold leading-snug tracking-tight">{text}</p>;
        }
        return <p key={i} className="whitespace-pre-wrap px-1 text-[14px] leading-relaxed">{text}</p>;
      }
      case "notice": {
        if (rt.ready && !rt.condsOk(b.when)) return null;
        const tone = b.tone === "warn" ? "#ff9f0a" : b.tone === "good" ? "#30d158" : accent;
        return (
          <p
            key={i}
            className={`${ck.tile} px-3.5 py-2.5 text-[12.5px] leading-relaxed`}
            style={{ background: `${tone}14`, color: dark ? shell.ink : "#3a3a3c", boxShadow: `inset 0 0 0 1px ${tone}28` }}
          >
            {fill(b.text, rt)}
          </p>
        );
      }
      case "stats": {
        const val = (m: string) => (rt.ready ? Math.round(rt.read(m)) : null);
        const display = b.display ?? "tiles";
        if (display === "big" && b.items.length) {
          const [first, ...rest] = b.items;
          return (
            <div key={i} className={`${ck.box} ${card} px-4 py-4`}>
              <p className={`text-[12px] font-semibold ${soft}`}>{first.label}</p>
              <p className="mt-0.5 text-[44px] font-black leading-none tabular-nums tracking-tight" style={{ color: accent }}>{val(first.metric) ?? "—"}</p>
              {rest.length ? (
                <div className={`mt-3 flex gap-4 border-t pt-2.5 ${dark ? "border-white/10" : "border-black/[0.06]"}`}>
                  {rest.map((x) => (
                    <span key={x.metric + x.label} className="min-w-0">
                      <b className="block text-[15px] tabular-nums">{val(x.metric) ?? "—"}</b>
                      <span className={`block truncate text-[11px] ${soft}`}>{x.label}</span>
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          );
        }
        if (display === "bars") {
          return (
            <div key={i} className={`space-y-2.5 ${ck.box} ${card} px-3.5 py-3`}>
              {b.items.map((x) => {
                const v = val(x.metric);
                const pct = Math.max(0, Math.min(100, v ?? 0));
                return (
                  <div key={x.metric + x.label}>
                    <div className="flex items-baseline justify-between text-[12.5px]">
                      <span className="font-semibold">{x.label}</span>
                      <span className={`tabular-nums ${soft}`}>{v ?? "—"}</span>
                    </div>
                    <div className={`mt-1 h-2 overflow-hidden rounded-full ${dark ? "bg-white/10" : "bg-black/[0.07]"}`}>
                      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: accent }} />
                    </div>
                  </div>
                );
              })}
            </div>
          );
        }
        if (display === "inline") {
          return (
            <div key={i} className={`flex ${ck.tile} ${card} divide-x ${hair} py-2`}>
              {b.items.map((x) => (
                <span key={x.metric + x.label} className="min-w-0 flex-1 px-2 text-center">
                  <b className="block text-[16px] tabular-nums" style={{ color: accent }}>{val(x.metric) ?? "—"}</b>
                  <span className={`block truncate text-[10.5px] ${soft}`}>{x.label}</span>
                </span>
              ))}
            </div>
          );
        }
        return (
          <div key={i} className="grid grid-cols-3 gap-2">
            {b.items.map((x) => (
              <div key={x.metric + x.label} className={`${ck.tile} px-2 py-2.5 text-center shadow-sm ${card}`}>
                <p className="text-[17px] font-bold tabular-nums" style={{ color: accent }}>{val(x.metric) ?? "—"}</p>
                <p className={`text-[11px] ${soft}`}>{x.label}</p>
              </div>
            ))}
          </div>
        );
      }
      case "list": {
        const items = (ai?.items?.length ? ai.items : b.items).filter((x) => !rt.ready || rt.condsOk(x.when));
        return (
          <div key={i}>
            {b.title && <p className={`mb-1.5 px-1 text-[12px] font-semibold tracking-wide ${soft}`}>{b.title}</p>}
            {!items.length && b.ai ? <p className={`px-1 py-3 text-[12.5px] ${soft}`}>{aiBusy ? "平台 AI 生成中…" : isConfigured(cfg) ? "点右上角刷新生成内容" : "需要接入 AI 才能生成"}</p> : null}
            {items.length ? renderList(b, items) : null}
          </div>
        );
      }
      case "feed": {
        const posts = ai?.posts?.length ? ai.posts : b.posts;
        const display = b.display ?? "cards";
        const avatar = (p: KkAppPost, size: string) =>
          p.avatar ? <img src={p.avatar} alt="" className={`${size} rounded-full object-cover`} /> : <span className={`grid ${size} place-items-center rounded-full text-[12px] font-bold text-white`} style={{ background: accent }}>{p.author.slice(0, 1)}</span>;
        const empty = !posts.length && b.ai ? <p className={`px-1 py-3 text-[12.5px] ${soft}`}>{aiBusy ? "平台 AI 生成中…" : isConfigured(cfg) ? "点右上角刷新生成内容" : "需要接入 AI 才能生成"}</p> : null;
        if (display === "masonry") {
          return (
            <div key={i}>
              {empty}
              <div className="columns-2 gap-2 [&>*]:mb-2">
                {posts.map((p) => (
                  <article key={p.id} className={`break-inside-avoid overflow-hidden ${ck.tile} ${card}`}>
                    {p.image && <img src={p.image} alt="" className="w-full object-cover" />}
                    <p className="px-2.5 pt-2 text-[13px] leading-snug">{fill(p.text, rt)}</p>
                    <div className="flex items-center gap-1.5 px-2.5 pb-2 pt-1.5">
                      {avatar(p, "h-5 w-5")}
                      <span className={`min-w-0 flex-1 truncate text-[11px] ${soft}`}>{p.author}</span>
                      {typeof p.likes === "number" && <span className={`text-[11px] ${soft}`}>♥ {p.likes}</span>}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          );
        }
        if (display === "thread") {
          return (
            <div key={i} className={`divide-y ${hair}`}>
              {empty}
              {posts.map((p) => (
                <article key={p.id} className="flex gap-2.5 px-1 py-3">
                  {avatar(p, "h-9 w-9 shrink-0")}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <b className="text-[13.5px]">{p.author}</b>
                      {p.time && <span className={`text-[11px] ${soft}`}>{p.time}</span>}
                    </div>
                    <p className="mt-0.5 whitespace-pre-wrap text-[14px] leading-relaxed">{fill(p.text, rt)}</p>
                    {p.image && <img src={p.image} alt="" className={`mt-2 max-h-48 w-full object-cover ${ck.tile}`} />}
                    {typeof p.likes === "number" && <p className={`mt-1 text-[11.5px] ${soft}`}>{p.likes} 赞</p>}
                  </div>
                </article>
              ))}
            </div>
          );
        }
        return (
          <div key={i} className="space-y-2">
            {empty}
            {posts.map((p) => (
              <article key={p.id} className={`${ck.tile} px-3 py-2.5 ${card}`}>
                <div className="flex items-center gap-2">
                  {avatar(p, "h-7 w-7")}
                  <b className="text-[13px]">{p.author}</b>
                  {p.time && <span className={`ml-auto text-[11px] ${soft}`}>{p.time}</span>}
                </div>
                <p className="mt-1.5 whitespace-pre-wrap text-[14px] leading-relaxed">{fill(p.text, rt)}</p>
                {p.image && <img src={p.image} alt="" className="mt-2 max-h-48 w-full rounded-xl object-cover" />}
                {typeof p.likes === "number" && <p className={`mt-1 text-[11.5px] ${soft}`}>{p.likes} 赞</p>}
              </article>
            ))}
          </div>
        );
      }
      case "chat":
        return (
          <div key={i} className="space-y-2">
            <p className={`text-center text-[12px] ${soft}`}>{b.contact}</p>
            {b.messages.map((m, j) => (
              <div key={j} className={`flex ${m.from === "me" ? "justify-end" : "justify-start"}`}>
                <span className={`max-w-[78%] whitespace-pre-wrap ${ck.tile} px-3 py-2 text-[14px] leading-relaxed ${m.from === "me" ? "text-white" : card}`} style={m.from === "me" ? { background: accent, color: isTerm ? "#04110a" : "#fff" } : undefined}>{fill(m.text, rt)}</span>
              </div>
            ))}
          </div>
        );
      case "buttons": {
        const display = b.display ?? "stack";
        const onColor = isTerm ? "#04110a" : "#fff";
        const btnStyle = (x: { style?: "primary" | "plain" }) =>
          x.style === "plain"
            ? { color: accent, background: `${accent}${isTerm ? "1f" : "16"}`, ...(isMono ? { boxShadow: "inset 0 0 0 1.5px #0a0a0a" } : {}) }
            : { background: accent, color: onColor };
        const wrap =
          display === "row" ? "flex gap-2"
          : display === "grid" ? "grid grid-cols-2 gap-2"
          : display === "pills" ? "flex flex-wrap gap-1.5"
          : "flex flex-col gap-2";
        return (
          <div key={i} className={wrap}>
            {b.items.map((x) => {
              const id = `${page.id}.${x.id}`;
              const why = isSettleAction(x.action) ? blockedReason(x.action, id) : "";
              const size =
                display === "pills" ? `rounded-full px-3.5 py-1.5 text-[13px]`
                : display === "grid" ? `${ck.tile} flex min-h-[4.25rem] flex-col items-start justify-end px-3 py-2.5 text-left text-[14px]`
                : display === "row" ? `${btnRadius} min-w-0 flex-1 px-2 py-2.5 text-[14px]`
                : `${btnRadius} px-4 py-2.5 text-[14.5px]`;
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => run(x.action, id)}
                  aria-disabled={!!why}
                  className={`${size} font-semibold shadow-sm transition active:scale-[0.98] ${why ? "opacity-45" : ""}`}
                  style={btnStyle(x)}
                >
                  {display === "grid" ? (
                    <>
                      <span className="block truncate">{x.label}</span>
                      {why ? <span className="block text-[11px] font-normal opacity-80">{why}</span> : null}
                    </>
                  ) : (
                    <>
                      <span className={display === "row" ? "block truncate" : undefined}>{x.label}</span>
                      {why && display === "stack" ? <span className="ml-1 text-[11.5px] font-normal">（{why}）</span> : null}
                    </>
                  )}
                </button>
              );
            })}
          </div>
        );
      }
      case "divider":
        return isMono
          ? <hr key={i} className="border-t-2 border-black" />
          : <hr key={i} className={dark ? "border-white/10" : "border-black/[0.06]"} />;
      default:
        return null;
    }
  };

  return (
    <div
      className={`relative flex h-full flex-col ${dark ? "bg-[#111]" : ""}`}
      style={{
        background: shell.background,
        color: shell.ink,
        ...(spec.theme?.font ? { fontFamily: FONT_STACK[spec.theme.font] } : {}),
      }}
      data-kk-mood={mood || "default"}
    >
      <TopBar
        title={stack.length ? page.title : name}
        onBack={stack.length ? back : undefined}
        backLabel="返回"
        dark={dark}
        onRefresh={aiBlocks.length ? () => setAiNonce((n) => n + 1) : undefined}
        refreshing={aiBusy}
      />
      <div className="min-h-0 flex-1 space-y-3.5 overflow-y-auto px-3 pb-4 pt-1">
        {pageBlocks.length ? pageBlocks.map(renderBlock) : <p className={`py-10 text-center text-[13px] ${soft}`}>这一页还没有内容</p>}
      </div>
      {tabs.length > 1 ? (
        <BottomTabs
          tabs={tabs}
          active={tabs.some((t) => t.id === page.id) ? page.id : tabs[0].id}
          onPick={(id) => { setStack([]); setPageId(id); }}
          accent={accent}
          dark={dark}
        />
      ) : null}
      {toast && <div className="pointer-events-none absolute inset-x-0 bottom-16 flex justify-center"><span className="rounded-full bg-black/80 px-4 py-1.5 text-[12.5px] text-white">{toast}</span></div>}
    </div>
  );
}
