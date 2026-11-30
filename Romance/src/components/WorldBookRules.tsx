/* 世界书条目 · 细化设定（模组编辑器与游戏内世界书共用）：
 * 首屏只留注入模式；概率 / 有效期 / 地点人物 / 互斥组收进折叠，避免一条设定铺满半屏。
 * 规则实现见 game/worldbookPick。 */
import { useId, useState, type ReactNode } from "react";
import type { WorldBookEntry, WorldBookMode } from "../lib/types";
import { worldBookBindNpcs, worldBookBindRooms, withWorldBookDeps } from "../lib/worldBookDeps";
import { modeOf } from "../game/worldbookPick";

type Opt = { id: string; name: string };
const field = "w-full min-w-0 rounded-full border border-line bg-paper-2 px-3 py-1 text-[12px] text-ink outline-none focus:border-jade";
const lab = "mb-0.5 block text-[10.5px] font-bold tracking-[0.12em] text-ink-soft";
const hint = "mt-0.5 text-[10px] leading-snug text-ink-soft";
const MODES: { k: WorldBookMode; t: string; d: string }[] = [
  { k: "keyword", t: "检索命中", d: "剧情/对话里出现下方关键词时，才把这条设定发给 AI" },
  { k: "constant", t: "每轮全局", d: "每回合都发给 AI（请尽量写短，别挤占剧情篇幅）" },
  { k: "once", t: "一次性", d: "命中并注入一次后，本局不再触发" },
];

const PROB_PRESETS = [
  { t: "必出", v: 100, tip: "命中就注入" },
  { t: "常出", v: 70, tip: "大多会注入" },
  { t: "偶发", v: 40, tip: "偶尔带上" },
  { t: "少见", v: 20, tip: "很少注入" },
] as const;

const DUR_PRESETS = [
  { t: "仅本轮", v: 0 },
  { t: "续 3 轮", v: 3 },
  { t: "续 5 轮", v: 5 },
  { t: "续 10 轮", v: 10 },
] as const;

const WEIGHT_PRESETS = [
  { t: "普通", v: 100 },
  { t: "优先", v: 150 },
  { t: "强优先", v: 250 },
] as const;

function chipClass(on: boolean) {
  return `rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
    on ? "border-jade bg-jade/15 text-jade" : "border-line bg-paper text-ink-soft hover:border-jade/50 hover:text-ink"
  }`;
}

function Fold({ title, summary, open, onToggle, children }: {
  title: string; summary?: string; open: boolean; onToggle: () => void; children: ReactNode;
}) {
  return (
    <div className="col-span-2 rounded-lg border border-line/70 bg-paper/30">
      <button type="button" className="flex w-full items-center justify-between gap-2 px-2.5 py-1.5 text-left"
        aria-expanded={open} onClick={onToggle}>
        <span className="min-w-0">
          <span className="text-[11.5px] font-bold text-ink">{title}</span>
          {!open && summary ? <span className="ml-1.5 truncate text-[10.5px] text-ink-soft">{summary}</span> : null}
        </span>
        <span className="shrink-0 text-[10.5px] text-ink-soft">{open ? "收起" : "展开"}</span>
      </button>
      {open && <div className="space-y-2 border-t border-line/60 px-2.5 py-2">{children}</div>}
    </div>
  );
}

/** 命中后的触发概率：快捷档 + 滑杆（默认收在「更多选项」里） */
export function WorldBookProbability({ e, onChange }: { e: WorldBookEntry; onChange: (p: Partial<WorldBookEntry>) => void }) {
  const prob = e.probability ?? 100;
  const known = PROB_PRESETS.some((p) => p.v === prob);
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className={lab}>触发概率</span>
        <span className="font-mono text-[12px] font-bold text-jade">{prob}%</span>
      </div>
      <div className="flex flex-wrap gap-1">
        {PROB_PRESETS.map((p) => (
          <button key={p.v} type="button" title={p.tip} aria-pressed={prob === p.v} className={chipClass(prob === p.v)}
            onClick={() => onChange({ probability: p.v })}>{p.t}</button>
        ))}
        {!known && (
          <span className="rounded-full border border-jade/40 bg-jade/10 px-2.5 py-0.5 text-[11px] font-semibold text-jade">自定义 {prob}%</span>
        )}
      </div>
      <input
        type="range" min={0} max={100} step={5} value={prob} aria-label="触发概率"
        onChange={(x) => onChange({ probability: Number(x.target.value) })}
        className="w-full cursor-pointer appearance-none rounded-full bg-line/60"
        style={{ accentColor: "var(--jade)", height: "6px" }}
      />
    </div>
  );
}

export function WorldBookModePills({ e, onChange }: { e: WorldBookEntry; onChange: (p: Partial<WorldBookEntry>) => void }) {
  const m = modeOf(e);
  return (
    <div className="space-y-1">
      <div className="inline-flex flex-wrap gap-1 rounded-full border border-line bg-paper-2 p-0.5" role="radiogroup" aria-label="注入模式">
        {MODES.map((x) => (
          <button key={x.k} type="button" role="radio" aria-checked={m === x.k} onClick={() => onChange({ mode: x.k, constant: x.k === "constant" })}
            className={`rounded-full px-3 py-1 text-[11.5px] font-bold transition ${m === x.k ? "bg-ink text-paper-2" : "text-ink-soft hover:text-ink"}`}>{x.t}</button>
        ))}
      </div>
      <p className="text-[10.5px] text-ink-soft">{MODES.find((x) => x.k === m)?.d}</p>
    </div>
  );
}

/** 功能注释：只列出本作品地点 / 人物（可选挂靠）；空列表时提示先去对应栏目添加，绝不回退娱乐圈地点 */
export function WorldBookDepsPicker({
  e,
  onChange,
  npcs,
  rooms,
}: {
  e: WorldBookEntry;
  onChange: (p: Partial<WorldBookEntry>) => void;
  npcs: Opt[];
  rooms: Opt[];
  /** @deprecated 地点/人物已可选；保留参数以免旧调用报错，忽略 */
  requireDeps?: boolean;
}) {
  const roomIds = worldBookBindRooms(e);
  const npcIds = worldBookBindNpcs(e);
  const toggle = (kind: "room" | "npc", id: string, on: boolean) => {
    const nextRooms = kind === "room" ? (on ? roomIds.filter((x) => x !== id) : [...roomIds, id]) : roomIds;
    const nextNpcs = kind === "npc" ? (on ? npcIds.filter((x) => x !== id) : [...npcIds, id]) : npcIds;
    onChange(withWorldBookDeps(e, nextRooms, nextNpcs));
  };
  const chip = (on: boolean, orphan?: boolean) =>
    `rounded-full border px-2 py-0.5 text-[11px] transition ${on ? "border-jade bg-jade/15 font-semibold text-jade" : orphan ? "border-danger/40 bg-danger/5 text-danger" : "border-line bg-paper text-ink hover:border-jade/60"}`;

  return (
    <div className="space-y-3 sm:col-span-2">
      <div>
        <p className={lab}>限定地点 · 选填</p>
        <p className={hint}>仅于所选地点注入；未选则不限。</p>
        {rooms.length === 0 ? (
          <p className="mt-1 rounded-lg border border-dashed border-line px-2.5 py-2 text-[11.5px] text-ink-soft">暂无地点，请先于「地点」中添加本作品地点。</p>
        ) : (
          <div className="mt-1 flex max-h-28 flex-wrap gap-1 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:thin]">
            {rooms.map((rm) => {
              const on = roomIds.includes(rm.id);
              return (
                <button key={rm.id} type="button" aria-pressed={on} onClick={() => toggle("room", rm.id, on)} className={chip(on)}>
                  {rm.name || rm.id}
                </button>
              );
            })}
          </div>
        )}
        {roomIds.filter((id) => !rooms.some((r) => r.id === id)).map((id) => (
          <button key={id} type="button" aria-pressed className={`${chip(true, true)} mt-1`} onClick={() => toggle("room", id, true)} title="地点已不存在，点击取消">
            {id}（已失效）
          </button>
        ))}
      </div>
      <div>
        <p className={lab}>限定在场人物 · 选填</p>
        <p className={hint}>仅当所选人物在场时注入；未选则不限。</p>
        {npcs.length === 0 ? (
          <p className="mt-1 rounded-lg border border-dashed border-line px-2.5 py-2 text-[11.5px] text-ink-soft">暂无人物，请先于「人物」中添加本作品人物。</p>
        ) : (
          <div className="mt-1 flex max-h-24 flex-wrap gap-1 overflow-y-auto overscroll-contain pr-0.5 [scrollbar-width:thin]">
            {npcs.map((n) => {
              const on = npcIds.includes(n.id);
              return (
                <button key={n.id} type="button" aria-pressed={on} onClick={() => toggle("npc", n.id, on)} className={chip(on)}>
                  {n.name || n.id}
                </button>
              );
            })}
          </div>
        )}
        {npcIds.filter((id) => !npcs.some((n) => n.id === id)).map((id) => (
          <button key={id} type="button" aria-pressed className={`${chip(true, true)} mt-1`} onClick={() => toggle("npc", id, true)} title="人物已不存在，点击取消">
            {id}（已失效）
          </button>
        ))}
      </div>
    </div>
  );
}

function isAdvancedTouched(e: WorldBookEntry) {
  const order = e.order ?? 100;
  const weight = e.weight ?? 100;
  return order !== 100 || weight !== 100 || !!e.group?.trim();
}

function isProbTouched(e: WorldBookEntry) {
  return modeOf(e) !== "constant" && (e.probability ?? 100) < 100;
}

function isDurTouched(e: WorldBookEntry) {
  return !!(e.duration && e.duration > 1);
}

function depsSummary(e: WorldBookEntry) {
  const nR = worldBookBindRooms(e).length;
  const nN = worldBookBindNpcs(e).length;
  if (!nR && !nN) return "不限场合";
  const parts: string[] = [];
  if (nR) parts.push(`地点×${nR}`);
  if (nN) parts.push(`人物×${nN}`);
  return parts.join(" · ");
}

function moreSummary(e: WorldBookEntry) {
  const bits: string[] = [];
  if (isProbTouched(e)) bits.push(`${e.probability ?? 100}%`);
  if (isDurTouched(e)) bits.push(`续${e.duration}轮`);
  if (isAdvancedTouched(e)) bits.push("已改顺序/权重");
  return bits.length ? bits.join(" · ") : "默认即可";
}

export default function WorldBookRules({ e, onChange, npcs, rooms, groups, requireDeps, includeModeAndOrder = false }: {
  e: WorldBookEntry;
  onChange: (p: Partial<WorldBookEntry>) => void;
  npcs: Opt[];
  rooms: Opt[];
  groups: string[];
  /** @deprecated 地点/人物已可选；保留参数以免旧调用报错，忽略 */
  requireDeps?: boolean;
  includeModeAndOrder?: boolean;
}) {
  const listId = useId();
  const duration = e.duration && e.duration > 1 ? e.duration : 0;
  const weight = e.weight ?? 100;
  const order = e.order ?? 100;
  const durKnown = DUR_PRESETS.some((p) => p.v === duration);
  const weightKnown = WEIGHT_PRESETS.some((p) => p.v === weight);
  const hasDeps = worldBookBindRooms(e).length + worldBookBindNpcs(e).length > 0;
  const hasMore = isProbTouched(e) || isDurTouched(e) || isAdvancedTouched(e);
  const [depsOpen, setDepsOpen] = useState(hasDeps);
  const [moreOpen, setMoreOpen] = useState(hasMore);
  const [advOpen, setAdvOpen] = useState(() => isAdvancedTouched(e));
  // 功能注释：概率默认收进「更多选项」；首屏只留模式（模组）或交给外层（局内面板）
  const showProb = modeOf(e) !== "constant";

  return (
    <div className="grid grid-cols-2 gap-2">
      {includeModeAndOrder ? (
        <div className="col-span-2"><WorldBookModePills e={e} onChange={onChange} /></div>
      ) : null}

      <Fold
        title="限定场合 · 选填"
        summary={depsSummary(e)}
        open={depsOpen}
        onToggle={() => setDepsOpen((v) => !v)}
      >
        <p className={hint}>
          约束本条注入条件，与人物档案归属无关。未选则不限；已选则须同时满足。
        </p>
        <WorldBookDepsPicker e={e} onChange={onChange} npcs={npcs} rooms={rooms} requireDeps={requireDeps} />
      </Fold>

      <Fold
        title="更多选项"
        summary={moreSummary(e)}
        open={moreOpen}
        onToggle={() => setMoreOpen((v) => !v)}
      >
        {showProb && <WorldBookProbability e={e} onChange={onChange} />}

        <div className="space-y-1">
          <span className={lab}>有效期</span>
          <div className="flex flex-wrap gap-1">
            {DUR_PRESETS.map((p) => (
              <button key={p.t} type="button" aria-pressed={duration === p.v} className={chipClass(duration === p.v)}
                onClick={() => onChange({ duration: p.v > 1 ? p.v : undefined })}>{p.t}</button>
            ))}
            {!durKnown && duration > 1 && (
              <span className="rounded-full border border-jade/40 bg-jade/10 px-2.5 py-0.5 text-[11px] font-semibold text-jade">自定义 {duration} 轮</span>
            )}
          </div>
          <label className="flex items-center gap-2">
            <span className="shrink-0 text-[10.5px] text-ink-soft">自定义轮数</span>
            <input type="number" min={0} max={99} className={`${field} max-w-[7rem]`} value={duration || ""} placeholder="空=仅本轮"
              onChange={(x) => {
                const n = Math.max(0, Math.min(99, Math.trunc(Number(x.target.value) || 0)));
                onChange({ duration: n > 1 ? n : undefined });
              }} />
          </label>
        </div>

        <div>
          <button type="button" className="flex w-full items-center justify-between rounded-md border border-line/60 bg-paper/50 px-2 py-1 text-left"
            aria-expanded={advOpen} onClick={() => setAdvOpen((v) => !v)}>
            <span className="text-[11px] font-bold text-ink">进阶 · 顺序 / 权重 / 互斥组</span>
            <span className="text-[10.5px] text-ink-soft">{advOpen ? "收起" : isAdvancedTouched(e) ? "已改过" : "一般不用改"}</span>
          </button>
          {advOpen && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              {includeModeAndOrder && (
                <label className="col-span-2 min-w-0 sm:col-span-1">
                  <span className={lab}>顺序 · 越小越靠前</span>
                  <input type="number" className={field} value={order}
                    onChange={(x) => onChange({ order: Number(x.target.value) || 0 })} />
                </label>
              )}
              <div className={`space-y-1 ${includeModeAndOrder ? "col-span-2 sm:col-span-1" : "col-span-2"}`}>
                <span className={lab}>检索权重</span>
                <div className="flex flex-wrap gap-1">
                  {WEIGHT_PRESETS.map((p) => (
                    <button key={p.v} type="button" aria-pressed={weight === p.v} className={chipClass(weight === p.v)}
                      onClick={() => onChange({ weight: p.v === 100 ? undefined : p.v })}>{p.t}</button>
                  ))}
                </div>
                <label className="flex items-center gap-2">
                  <span className="shrink-0 text-[10.5px] text-ink-soft">数值</span>
                  <input type="number" min={1} max={1000} className={`${field} max-w-[7rem]`} value={weight}
                    onChange={(x) => {
                      const n = Math.max(1, Math.min(1000, Math.trunc(Number(x.target.value) || 100)));
                      onChange({ weight: n === 100 ? undefined : n });
                    }} />
                  {!weightKnown && weight !== 100 && (
                    <span className="text-[10.5px] text-jade">自定义</span>
                  )}
                </label>
              </div>
              <label className="col-span-2 block">
                <span className={lab}>互斥组 · 同组只注入一条</span>
                {groups.length > 0 && (
                  <div className="mb-1.5 flex flex-wrap gap-1">
                    {groups.map((g) => (
                      <button key={g} type="button" aria-pressed={e.group === g} className={chipClass(e.group === g)}
                        onClick={() => onChange({ group: e.group === g ? undefined : g })}>{g}</button>
                    ))}
                  </div>
                )}
                <input className={field} list={listId} value={e.group ?? ""} placeholder="如：掌门身份、真假结局"
                  onChange={(x) => onChange({ group: x.target.value.trim() ? x.target.value : undefined })} />
                <datalist id={listId}>{groups.map((g) => <option key={g} value={g} />)}</datalist>
              </label>
            </div>
          )}
        </div>
      </Fold>
    </div>
  );
}

/* 列表摘要用的短标签 */
export function wbBadges(e: WorldBookEntry): string[] {
  const m = modeOf(e);
  const out = [m === "constant" ? "每轮" : m === "once" ? "一次性" : "检索"];
  const prob = e.probability ?? 100;
  if (m !== "constant" && prob < 100) out.push(`${prob}%`);
  if (e.duration && e.duration > 1) out.push(`持续${e.duration}轮`);
  const nR = worldBookBindRooms(e).length;
  const nN = worldBookBindNpcs(e).length;
  if (nR) out.push(`地点×${nR}`);
  if (nN) out.push(`人物×${nN}`);
  if (e.group) out.push(`组·${e.group}`);
  // 功能注释：作者勾选「在游戏内展示」时列表角标提示，便于扫一眼哪些对玩家公开
  if (e.showInGame === true) out.push("游戏内");
  return out;
}
