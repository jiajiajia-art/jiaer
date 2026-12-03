/**
 * 手机应用运行时：渲染 kkapp@1 配置应用（mods/kkmod/phoneApp.ts）。
 * KkAppView 只管界面；数值读写交给运行时适配器：
 *   - 游戏内（默认导出 KkAppRenderer）：引擎 applyEffectList 结算，一次性 / 冷却记在规则变量里随存档走；
 *   - 实时预览（KkAppPreviewHost）：沙盒适配器，不碰存档。
 * list/feed/text 可挂 ai.prompt：打开或点刷新时走平台 AI 按当前世界现写。
 */
import { useEffect, useMemo, useState } from "react";
import { useGame } from "../../store/gameCtx";
import { applyEffectList, evalFixedCond, metricVal } from "../../game/fixedEvents";
import { tripPoints } from "../../game/mud";
import { logAct } from "../../game/phoneLink";
import { complete, isConfigured } from "../../lib/ai";
import { loadConfig } from "../../lib/store";
import { worldContext } from "./studio/live";
import type { AIConfig, FixedCond, FixedEffect } from "../../lib/types";
import type { GameState as SimState } from "../../game/logic";
import type { KkAppAction, KkAppBlock, KkAppCond, KkAppItem, KkAppMood, KkAppPost, KkAppSpec } from "../../mods/kkmod/phoneApp";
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
  if (dark || mood === "night") return { background: "#111", card: "bg-white/[0.07]", soft: "text-white/55", hair: "divide-white/10", btnRadius: "rounded-xl" };
  if (mood === "paper") return {
    background: `linear-gradient(180deg, #f3efe6 0%, #efe8da 42%, #e8e0d0 100%)`,
    card: "bg-[#fffaf0]/92", soft: "text-black/45", hair: "divide-[#d9cfc0]", btnRadius: "rounded-lg",
  };
  if (mood === "ink") return {
    background: `linear-gradient(180deg, #e8ecef 0%, #dde3e8 40%, #d2dae2 100%)`,
    card: "bg-white/90", soft: "text-black/45", hair: "divide-black/[0.07]", btnRadius: "rounded-md",
  };
  if (mood === "candy") return {
    background: `linear-gradient(180deg, ${accent}22 0%, #fff5f8 38%, #f7f2ff 100%)`,
    card: "bg-white/85", soft: "text-black/45", hair: "divide-black/[0.05]", btnRadius: "rounded-full",
  };
  if (mood === "clean") return {
    background: `linear-gradient(180deg, #f5f7fa 0%, #eef1f6 50%, #e8ecf2 100%)`,
    card: "bg-white/95", soft: "text-black/40", hair: "divide-black/[0.05]", btnRadius: "rounded-xl",
  };
  return {
    background: `linear-gradient(180deg, ${accent}14 0%, #f2f2f7 42%, #eef0f5 100%)`,
    card: "bg-white/80", soft: "text-black/45", hair: "divide-black/[0.05]", btnRadius: "rounded-full",
  };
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
          : "#0a84ff");
  const mood = spec.theme?.mood ?? inferMood(spec.theme?.accent || accent, spec.theme?.dark);
  const dark = !!spec.theme?.dark || mood === "night";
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
  const btnRadius = shell.btnRadius;
  const listChrome = mood === "clean" ? "dot" : mood === "candy" ? "bar" : mood === "ink" || mood === "paper" ? "spine" : "spine";

  const renderBlock = (b: KkAppBlock, i: number) => {
    const ai = aiMap[`${page.id}.${i}`];
    switch (b.kind) {
      case "header":
        return (
          <div
            key={i}
            className="relative overflow-hidden rounded-[22px] shadow-[0_8px_24px_-12px_rgba(0,0,0,0.28)]"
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
      case "text": {
        if (rt.ready && !rt.condsOk(b.when)) return null;
        const text = ai?.text || b.text;
        return <p key={i} className="whitespace-pre-wrap px-1 text-[14px] leading-relaxed">{fill(text, rt)}</p>;
      }
      case "notice": {
        if (rt.ready && !rt.condsOk(b.when)) return null;
        const tone = b.tone === "warn" ? "#ff9f0a" : b.tone === "good" ? "#30d158" : accent;
        return (
          <p
            key={i}
            className="rounded-2xl px-3.5 py-2.5 text-[12.5px] leading-relaxed"
            style={{ background: `${tone}14`, color: dark ? "#fff" : "#3a3a3c", boxShadow: `inset 0 0 0 1px ${tone}28` }}
          >
            {fill(b.text, rt)}
          </p>
        );
      }
      case "stats":
        return (
          <div key={i} className="grid grid-cols-3 gap-2">
            {b.items.map((x) => (
              <div key={x.metric + x.label} className={`rounded-2xl px-2 py-2.5 text-center shadow-sm ${card}`}>
                <p className="text-[17px] font-bold tabular-nums" style={{ color: accent }}>{rt.ready ? Math.round(rt.read(x.metric)) : "—"}</p>
                <p className={`text-[11px] ${soft}`}>{x.label}</p>
              </div>
            ))}
          </div>
        );
      case "list": {
        const items = (ai?.items?.length ? ai.items : b.items).filter((x) => !rt.ready || rt.condsOk(x.when));
        return (
          <div key={i}>
            {b.title && <p className={`mb-1.5 px-1 text-[12px] font-semibold tracking-wide ${soft}`}>{b.title}</p>}
            {!items.length && b.ai ? <p className={`px-1 py-3 text-[12.5px] ${soft}`}>{aiBusy ? "平台 AI 生成中…" : isConfigured(cfg) ? "点右上角刷新生成内容" : "需要接入 AI 才能生成"}</p> : null}
            <ul className={`overflow-hidden ${mood === "candy" ? "space-y-2 bg-transparent shadow-none" : `rounded-[20px] shadow-[0_4px_18px_-10px_rgba(0,0,0,0.22)] ${card} divide-y ${hair}`}`}>
              {items.map((x) => {
                const why = x.action ? blockedReason(x.action, `${page.id}.${x.id}`) : "";
                const title = fill(x.title, rt);
                const cover = x.image || listCover(x.id + title, accent, mood);
                const live = !!x.action;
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
                const rowInner = (
                  <>
                    <span
                      className={`relative shrink-0 overflow-hidden shadow-[1px_2px_6px_rgba(0,0,0,0.16)] ${listChrome === "dot" ? "h-10 w-10 rounded-full" : listChrome === "bar" ? "h-11 w-1.5 rounded-full" : "h-[3.25rem] w-11 rounded-[9px]"}`}
                      style={x.image ? undefined : listChrome === "dot" ? { background: accent } : { background: cover }}
                    >
                      {thumb}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <b className="truncate text-[14.5px] tracking-tight">{title}</b>
                        {x.badge && (
                          <span className="shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold text-white" style={{ background: accent }}>
                            {x.badge}
                          </span>
                        )}
                      </span>
                      {x.subtitle && <span className={`mt-0.5 block truncate text-[12.5px] ${soft}`}>{fill(x.subtitle, rt)}</span>}
                      {x.action && why && isSettleAction(x.action) ? <span className="mt-0.5 block text-[11px] text-[#ff9f0a]">{why}</span> : null}
                    </span>
                    {x.meta && <span className={`shrink-0 text-[12px] ${soft}`}>{fill(x.meta, rt)}</span>}
                    {x.action?.go && <span className={`text-[18px] leading-none ${soft}`}>›</span>}
                  </>
                );
                return (
                  <li key={x.id} className={mood === "candy" ? `overflow-hidden rounded-2xl ${card}` : undefined}>
                    {live ? (
                      <button
                        type="button"
                        onClick={() => x.action && run(x.action, `${page.id}.${x.id}`)}
                        className="flex w-full items-center gap-3 px-3 py-3 text-left transition active:bg-black/[0.03]"
                      >
                        {rowInner}
                      </button>
                    ) : (
                      <div className="flex w-full items-center gap-3 px-3 py-3 text-left">
                        {rowInner}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        );
      }
      case "feed": {
        const posts = ai?.posts?.length ? ai.posts : b.posts;
        return (
          <div key={i} className="space-y-2">
            {!posts.length && b.ai ? <p className={`px-1 py-3 text-[12.5px] ${soft}`}>{aiBusy ? "平台 AI 生成中…" : isConfigured(cfg) ? "点右上角刷新生成内容" : "需要接入 AI 才能生成"}</p> : null}
            {posts.map((p) => (
              <article key={p.id} className={`rounded-2xl px-3 py-2.5 ${card}`}>
                <div className="flex items-center gap-2">
                  {p.avatar ? <img src={p.avatar} alt="" className="h-7 w-7 rounded-full object-cover" /> : <span className="grid h-7 w-7 place-items-center rounded-full text-[12px] font-bold text-white" style={{ background: accent }}>{p.author.slice(0, 1)}</span>}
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
                <span className={`max-w-[78%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-[14px] leading-relaxed ${m.from === "me" ? "text-white" : card}`} style={m.from === "me" ? { background: accent } : undefined}>{fill(m.text, rt)}</span>
              </div>
            ))}
          </div>
        );
      case "buttons":
        return (
          <div key={i} className="flex flex-col gap-2">
            {b.items.map((x) => {
              const id = `${page.id}.${x.id}`;
              const why = isSettleAction(x.action) ? blockedReason(x.action, id) : "";
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => run(x.action, id)}
                  aria-disabled={!!why}
                  className={`${btnRadius} px-4 py-2.5 text-[14.5px] font-semibold shadow-sm transition active:scale-[0.98] ${why ? "opacity-45" : ""}`}
                  style={x.style === "plain" ? { color: accent, background: `${accent}16` } : { background: accent, color: "#fff" }}
                >
                  {x.label}{why ? <span className="ml-1 text-[11.5px] font-normal">（{why}）</span> : null}
                </button>
              );
            })}
          </div>
        );
      case "divider":
        return <hr key={i} className={dark ? "border-white/10" : "border-black/[0.06]"} />;
      default:
        return null;
    }
  };

  return (
    <div
      className={`relative flex h-full flex-col ${dark ? "bg-[#111] text-white" : "text-[#181818]"}`}
      style={{ background: shell.background }}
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
