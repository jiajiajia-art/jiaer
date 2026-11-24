import type { ScheduleCatCfg } from "../mods/types";
import { resolveScheduleCats } from "../game/scheduleCats";
import { RAW_STAT_LABELS, RAW_STAT_ORDER, type GradeReq, type SideJob, type StatsSlot, type WeekendAct } from "../game/data";
import { FIXED_METRICS } from "../game/fixedEvents";
import type { AttrDef } from "../lib/types";

/* 模组编辑器 · 打工 / 周末活动：名称、收支、压力、自定义属性收益，以及解锁条件（任意属性门槛 + 打工前一档完成次数） */
type Range = [number, number];
type Opt = { v: string; l: string };
const inp = "w-full min-w-0 rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12px] text-ink placeholder:text-ink-soft/70 focus:border-jade focus:outline-none";
const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40";
const uid = (p: string) => `${p}_${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 4)}`;
const num = (v: string) => Number(v) || 0;

function ReqRows({ value, opts, onChange }: { value?: GradeReq[]; opts: Opt[]; onChange: (v?: GradeReq[]) => void }) {
  const list = value ?? [];
  const commit = (n: GradeReq[]) => onChange(n.length ? n : undefined);
  return (
    <div className="space-y-1">
      {list.map((r, i) => (
        <div key={i} className="flex items-center gap-1.5">
          <span className="shrink-0 text-[10.5px] text-ink-soft">解锁</span>
          <select className={inp} value={r.metric} onChange={(e) => commit(list.map((x, j) => (j === i ? { ...x, metric: e.target.value } : x)))}>
            {!opts.some((o) => o.v === r.metric) && <option value={r.metric}>{r.metric}（已删除）</option>}
            {opts.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
          </select>
          <span className="shrink-0 text-[11px] text-ink-soft">≥</span>
          <input type="number" className={`${inp} w-16 shrink-0`} value={r.min} onChange={(e) => commit(list.map((x, j) => (j === i ? { ...x, min: num(e.target.value) } : x)))} />
          <button className={`${btn} shrink-0`} onClick={() => commit(list.filter((_, j) => j !== i))} aria-label="删除条件">×</button>
        </div>
      ))}
      <button className={btn} disabled={!opts.length} onClick={() => commit([...list, { metric: opts[0].v, min: 10 }])}>＋ 解锁条件</button>
    </div>
  );
}

function GainRows({ value, attrs, onChange }: { value?: Record<string, Range>; attrs: AttrDef[]; onChange: (v?: Record<string, Range>) => void }) {
  const rows = Object.entries(value ?? {});
  const commit = (r: [string, Range][]) => onChange(r.length ? Object.fromEntries(r) : undefined);
  if (!attrs.length) return null;
  const used = new Set(rows.map(([k]) => k));
  return (
    <div className="space-y-1">
      {rows.map(([k, r], i) => (
        <div key={i} className="flex items-center gap-1.5">
          <select className={inp} value={k} onChange={(e) => commit(rows.map((x, j) => (j === i ? [e.target.value, x[1]] : x)))}>
            {!attrs.some((a) => a.id === k) && <option value={k}>{k}（已删除）</option>}
            {attrs.map((a) => <option key={a.id} value={a.id} disabled={a.id !== k && used.has(a.id)}>{a.label || a.id}</option>)}
          </select>
          <span className="shrink-0 text-[11px] text-ink-soft">+</span>
          <input type="number" className={`${inp} w-14 shrink-0`} value={r[0]} onChange={(e) => commit(rows.map((x, j) => (j === i ? [x[0], [num(e.target.value), x[1][1]]] : x)))} />
          <span className="shrink-0 text-[11px] text-ink-soft">~</span>
          <input type="number" className={`${inp} w-14 shrink-0`} value={r[1]} onChange={(e) => commit(rows.map((x, j) => (j === i ? [x[0], [x[1][0], num(e.target.value)]] : x)))} />
          <button className={`${btn} shrink-0`} onClick={() => commit(rows.filter((_, j) => j !== i))} aria-label="删除收益">×</button>
        </div>
      ))}
      <button className={btn} disabled={used.size >= attrs.length} onClick={() => { const f = attrs.find((a) => !used.has(a.id)); if (f) commit([...rows, [f.id, [1, 3]]]); }}>＋ 自定义属性收益</button>
    </div>
  );
}

export default function ModActsEditor({ jobs, acts, stats, attrs, categories, onChange, builtinFame = false }: {
  jobs?: SideJob[]; acts?: WeekendAct[]; stats?: StatsSlot; attrs?: AttrDef[]; categories?: ScheduleCatCfg[];
  /** 功能注释：作品基于娱乐圈底座时才露出内置「名气 / 口碑」字段；其他题材用「解锁条件」+ 建角属性 */
  builtinFame?: boolean;
  onChange: (p: { sideJobs?: SideJob[]; weekendActs?: WeekendAct[] }) => void;
}) {
  const hidden = new Set(stats?.hidden ?? []);
  const opts: Opt[] = [
    ...RAW_STAT_ORDER.filter((k) => !hidden.has(k)).map((k) => ({ v: `stat:${k}`, l: (typeof stats?.labels?.[k] === "string" ? stats.labels![k]!.trim() : "") || RAW_STAT_LABELS[k] })),
    ...FIXED_METRICS.filter((m) => !m.key.startsWith("c:") && m.key !== "week").map((m) => ({ v: m.key, l: m.label })),
    ...(Array.isArray(attrs) ? attrs : []).map((a) => ({ v: `c:${a.id}`, l: `${a.label || a.id}（自定义）` })),
  ];
  const jl = jobs ?? [];
  const al = acts ?? [];
  const cats = resolveScheduleCats(categories, () => "任务");
  const setJobs = (n: SideJob[]) => onChange({ sideJobs: n.length ? n : undefined });
  const setActs = (n: WeekendAct[]) => onChange({ weekendActs: n.length ? n : undefined });
  const pj = (i: number, p: Partial<SideJob>) => setJobs(jl.map((j, k) => (k === i ? { ...j, ...p } : j)));
  const pa = (i: number, p: Partial<WeekendAct>) => setActs(al.map((a, k) => (k === i ? { ...a, ...p } : a)));

  return (
    <div className="space-y-4">
      {(jl.length > 0 || categories?.some((cat) => cat.id === "job")) && <div className="space-y-2">
        <p className="text-[12px] font-bold text-ink">打工 <span className="font-normal text-ink-soft">· 按列表顺序为档位，从空白自填</span></p>
        {!jl.length && <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-[11.5px] text-ink-soft">还没有打工档位。列表顺序就是解锁顺序，可设置做满上一档几次才解锁下一档。</p>}
        {jl.map((j, i) => (
          <div key={j.id} className="space-y-1.5 rounded-xl border border-line bg-paper p-2.5">
            <div className="flex items-center gap-1.5">
              <input className={inp} value={j.label} placeholder="名称，如：餐馆帮工" onChange={(e) => pj(i, { label: e.target.value })} />
              <button className={`${btn} shrink-0`} onClick={() => setJobs(jl.filter((_, k) => k !== i))} aria-label="删除">×</button>
            </div>
            <input className={inp} value={j.note} placeholder="说明" onChange={(e) => pj(i, { note: e.target.value })} />
            <div className="grid grid-cols-3 gap-1.5">
              {(builtinFame || j.fameReq ? [["pay", "收入"], ["stress", "压力"], ["fameReq", "名气门槛"]] as const : [["pay", "收入"], ["stress", "压力"]] as const).map(([k, l]) => (
                <label key={k} className="block text-[10.5px] text-ink-soft">{l}
                  <input type="number" className={`${inp} mt-0.5`} value={j[k]} onChange={(e) => pj(i, { [k]: num(e.target.value) } as Partial<SideJob>)} />
                </label>
              ))}
            </div>
            {i > 0 && (
              <label className="flex items-center gap-1.5 text-[10.5px] text-ink-soft">
                需先做满「{jl[i - 1].label}」
                <input type="number" min={0} className={`${inp} w-14`} value={j.needPrev ?? 0} onChange={(e) => pj(i, { needPrev: Math.max(0, Math.round(num(e.target.value))) || undefined })} />
                次
              </label>
            )}
            <GainRows value={j.cgain} attrs={attrs ?? []} onChange={(cgain) => pj(i, { cgain })} />
            <ReqRows value={j.reqs} opts={opts} onChange={(reqs) => pj(i, { reqs })} />
          </div>
        ))}
        <button className={btn} onClick={() => setJobs([...jl, { id: uid("sj"), label: "", pay: 0, stress: 0, fameReq: 0, note: "", needPrev: jl.length ? 3 : undefined }])}>＋ 添加打工</button>
      </div>}

      {(al.length > 0 || categories?.some((cat) => !["work", "lesson", "job"].includes(cat.id))) && <div className="space-y-2">
        <p className="text-[12px] font-bold text-ink">自定义日程 <span className="font-normal text-ink-soft">· 从空白自填</span></p>
        {!al.length && <p className="rounded-xl border border-dashed border-line px-3 py-3 text-center text-[11.5px] text-ink-soft">添加活动，填写名称、效果和所属分类。</p>}
        {al.map((a, i) => (
          <div key={a.id} className="space-y-1.5 rounded-xl border border-line bg-paper p-2.5">
            <div className="flex items-center gap-1.5">
              <input className={inp} value={a.name} placeholder="活动名" onChange={(e) => pa(i, { name: e.target.value })} />
              <button className={`${btn} shrink-0`} onClick={() => setActs(al.filter((_, k) => k !== i))} aria-label="删除">×</button>
            </div>
            <div className="flex items-center gap-1.5">
              <input className={inp} value={a.effect} placeholder="效果说明" onChange={(e) => pa(i, { effect: e.target.value })} />
              <select className={`${inp} w-28 shrink-0`} aria-label="日程分类" value={a.cat ?? (a.id === "recuperate" ? "rest" : "social")} onChange={(e) => pa(i, { cat: e.target.value })}>
                {a.cat && !cats.meta[a.cat] && <option value={a.cat}>已删除分类（请重新选择）</option>}
                {cats.order.filter((id) => !["work", "lesson", "job"].includes(id)).map((id) => <option key={id} value={id}>{cats.meta[id].label}</option>)}
              </select>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {(builtinFame || a.fame || a.reputation ? [["cost", "花费"], ["stress", "压力"], ["fame", "名气"], ["reputation", "口碑"]] as const : [["cost", "花费"], ["stress", "压力"]] as const).map(([k, l]) => (
                <label key={k} className="block text-[10.5px] text-ink-soft">{l}
                  <input type="number" className={`${inp} mt-0.5`} value={(a[k] as number | undefined) ?? 0} onChange={(e) => pa(i, { [k]: num(e.target.value) } as Partial<WeekendAct>)} />
                </label>
              ))}
            </div>
            <GainRows value={a.cgain} attrs={attrs ?? []} onChange={(cgain) => pa(i, { cgain })} />
            <ReqRows value={a.reqs} opts={opts} onChange={(reqs) => pa(i, { reqs })} />
          </div>
        ))}
        <button className={btn} onClick={() => setActs([...al, { id: uid("wk"), name: "", effect: "", icon: "", cost: 0, energy: 0, stress: 0 }])}>＋ 添加活动</button>
      </div>}
    </div>
  );
}
