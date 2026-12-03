import { IconClose } from "../lib/icons";
import { CondRow, questOpts, sideOpts, useDraftDefaults } from "./FixedEventsPanel";
import type { FixedCond, FixedEvent, QuestNode, Sideline, Storyline } from "../lib/types";
import { pruneEmptyCondGroups } from "../game/safeConds";

/* 模组编辑器 · 剧情线 · 主线：有序节点，每天结束由代码判定完成 / 失败。
 * 功能注释：主线节点只配目标说明与完成/失败条件；编辑器不再提供奖励或激活事件入口。 */
const inp = "min-w-0 w-full rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12.5px] text-ink outline-none focus:border-jade";
const sel = "rounded-md border border-line bg-paper-2 px-1.5 py-0.5 text-[11.5px]";
const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40";
const link = "text-[11.5px] font-semibold text-jade hover:underline";
const uid = (p: string) => `${p}_${Date.now().toString(36).slice(-4)}${Math.random().toString(36).slice(2, 5)}`;
/* 功能注释：新节点默认条件取当前作品属性（dd 带草稿引用池）；没有属性就留空不预选 */
const newNode = (dd: ReturnType<typeof useDraftDefaults>): QuestNode => ({ id: uid("qn"), name: "", desc: "", conds: [dd.cond("metric")] });

/** 功能注释：写回节点条件时清掉空括号子组，避免脏稿留下无用 group。 */
const cleanConds = (list?: FixedCond[]) => pruneEmptyCondGroups(list ?? []);

export function EventPicks({ label, ids, events, onChange }: { label: string; ids?: string[]; events: FixedEvent[]; onChange: (v?: string[]) => void }) {
  const list = ids ?? [];
  const name = (id: string) => events.find((e) => e.id === id)?.name || `已失效：${id}`;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-[11px] font-bold text-ink-soft">{label}</span>
      {list.map((id) => (
        <span key={id} className="inline-flex items-center gap-1 rounded-full bg-jade/10 px-2 py-0.5 text-[11px] text-jade">
          {name(id)}
          <button aria-label="移除" className="hover:text-danger" onClick={() => { const n = list.filter((x) => x !== id); onChange(n.length ? n : undefined); }}><IconClose size={14} /></button>        </span>
      ))}
      <select className={sel} value="" onChange={(e) => e.target.value && onChange([...list, e.target.value])}>
        <option value="">＋ 选择事件</option>
        {events.filter((e) => !list.includes(e.id)).map((e) => <option key={e.id} value={e.id}>{e.name || "未命名"} · {e.id}</option>)}
      </select>
    </div>
  );
}

function NodeCard({ n, idx, total, events, quests, sides, onChange, onMove, onDelete }: {
  n: QuestNode; idx: number; total: number; events: FixedEvent[]; quests: ReturnType<typeof questOpts>; sides: ReturnType<typeof sideOpts>;
  onChange: (n: QuestNode) => void; onMove: (d: -1 | 1) => void; onDelete: () => void;
}) {
  const dd = useDraftDefaults();
  const conds = cleanConds(n.conds);
  const fails = cleanConds(n.failConds);
  const setConds = (next: FixedCond[]) => onChange({ ...n, conds: cleanConds(next) });
  const setFails = (next: FixedCond[]) => {
    const f = cleanConds(next);
    onChange({ ...n, failConds: f.length ? f : undefined });
  };
  return (
    <div className={`space-y-1.5 rounded-xl border-l-[3px] bg-paper/60 py-2 pl-3 pr-2 ${n.optional ? "border-gold/70" : "border-jade/70"}`}>
      <div className="flex items-center gap-1.5">
        <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-black ${n.optional ? "bg-gold/15 text-gold" : idx === 0 ? "bg-coral/15 text-coral" : "bg-jade/15 text-jade"}`}>{n.optional ? "可选目标" : idx === 0 ? "开局第 1 步" : `第 ${idx + 1} 步`}</span>
        <input className={inp} value={n.name} maxLength={24} placeholder={idx === 0 ? "开局眼前要做的事（如：择选东宫妃嫔）" : "节点名称（如：拿下首个主角）"} onChange={(e) => onChange({ ...n, name: e.target.value })} />
        <label className="flex shrink-0 items-center gap-1 text-[11px] text-ink-soft">
          <input type="checkbox" checked={!!n.optional} onChange={(e) => onChange({ ...n, optional: e.target.checked || undefined })} />可选
        </label>
        <button className="text-[12px] text-ink-soft hover:text-jade disabled:opacity-30" disabled={idx === 0} onClick={() => onMove(-1)} aria-label="上移">↑</button>
        <button className="text-[12px] text-ink-soft hover:text-jade disabled:opacity-30" disabled={idx === total - 1} onClick={() => onMove(1)} aria-label="下移">↓</button>
        <button className="text-[12px] text-ink-soft hover:text-danger" onClick={onDelete} aria-label="删除节点"><IconClose size={14} /></button>
      </div>
      <input className={inp} value={n.desc ?? ""} maxLength={80} placeholder={idx === 0 ? "开局说明：谁在场、要玩家立刻选什么/表什么态" : "目标说明（给玩家与 AI 看，如：在年底前拿下第一个主角）"} onChange={(e) => onChange({ ...n, desc: e.target.value || undefined })} />

      <div className="flex flex-wrap items-center gap-2 pt-0.5">
        <p className="text-[11px] font-bold text-ink-soft">完成条件</p>
        {conds.length > 1 && (
          <select className={sel} value={n.match ?? "all"} onChange={(e) => onChange({ ...n, match: e.target.value as "all" | "any" })}>
            <option value="all">全部满足</option><option value="any">任一满足</option>
          </select>
        )}
        <span className="text-[10.5px] text-ink-soft">常用：属性 · 已触发事件 · 已过时间。右侧「删除」可去掉条件；更多种类点行内「更多条件…」。</span>
      </div>
      {conds.map((c, i) => (
        <CondRow key={i} c={c} events={events} selfId="" quests={quests} sides={sides} simple onChange={(x) => setConds(conds.map((y, j) => (j === i ? x : y)))} onDelete={() => setConds(conds.filter((_, j) => j !== i))} />
      ))}
      {!conds.length && <p className="text-[11px] text-danger">没有完成条件的节点不会自动完成</p>}

      {fails.length > 0 && (
        <>
          <p className="pt-0.5 text-[11px] font-bold text-ink-soft">失败条件（任一满足即失败）</p>
          {fails.map((c, i) => (
            <CondRow key={i} c={c} events={events} selfId="" quests={quests} sides={sides} simple onChange={(x) => setFails(fails.map((y, j) => (j === i ? x : y)))} onDelete={() => setFails(fails.filter((_, j) => j !== i))} />
          ))}
        </>
      )}

      <div className="flex flex-wrap items-center gap-3 pt-0.5">
        <button className={link} onClick={() => setConds([...conds, dd.cond("metric")])}>＋ 完成条件</button>
        <button className={link} onClick={() => setFails([...fails, dd.cond("time")])}>＋ 失败条件</button>
      </div>
    </div>
  );
}

function healNode(n: QuestNode): QuestNode {
  const conds = cleanConds(n.conds);
  const fail = cleanConds(n.failConds);
  return { ...n, conds, failConds: fail.length ? fail : undefined };
}

/** 功能注释：新建一条空主线（标题行「＋ 新增」与编辑器共用） */
export function blankStoryline(dd: ReturnType<typeof useDraftDefaults>): Storyline {
  return { id: uid("sl"), name: "主线", nodes: [newNode(dd)] };
}

/** 功能注释：挂在「主线」标题右侧的新增按钮 */
export function StorylineAddButton({ value, onChange }: { value?: Storyline[]; onChange: (v?: Storyline[]) => void }) {
  const dd = useDraftDefaults();
  const list = value ?? [];
  return (
    <button type="button" className={btn} onClick={() => onChange([...list, blankStoryline(dd)])}>＋ 新增</button>
  );
}

export default function StorylinesEditor({ value, sidelines, events = [], onChange }: { value?: Storyline[]; sidelines?: Sideline[]; events?: FixedEvent[]; onChange: (v?: Storyline[]) => void }) {
  const dd = useDraftDefaults();
  const list = value ?? [];
  const quests = questOpts(list);
  const sides = sideOpts(sidelines ?? []);
  const commit = (n: Storyline[]) => onChange(n.length ? n : undefined);
  const set = (id: string, p: Partial<Storyline>) => commit(list.map((l) => (l.id === id ? { ...l, ...p } : l)));
  const setNodes = (l: Storyline, nodes: QuestNode[]) => set(l.id, { nodes: nodes.map(healNode) });

  return (
    <div className="space-y-2.5">
      <p className="rounded-xl border border-coral/20 bg-coral/[0.05] px-3 py-2 text-[11.5px] leading-relaxed text-ink-soft">
        开局会把<strong className="font-semibold text-ink">第一条启用主线的第 1 步</strong>当成第一幕来写。请把第一步写成「眼前正在发生、能立刻选人/表态」的事，并配上开局已相识的人物；简介可写长期目标。
      </p>
      {!list.length && <p className="wg-story-empty rounded-xl px-3 py-3 text-center text-[12px] text-ink-soft">还没有主线</p>}
      {list.map((l) => (
        <div key={l.id} className={`space-y-2 rounded-2xl border border-line bg-paper-2/60 p-2.5 ${l.enabled === false ? "opacity-60" : ""}`}>
          <div className="flex items-center gap-2">
            <input className={`${inp} !text-[13px] font-bold`} value={String(l.name ?? "")} maxLength={24} placeholder="主线名称" onChange={(e) => set(l.id, { name: e.target.value })} />
            <label className="flex shrink-0 items-center gap-1 text-[11px] text-ink-soft">
              <input type="checkbox" checked={l.enabled !== false} onChange={(e) => set(l.id, { enabled: e.target.checked ? undefined : false })} />启用
            </label>
            <button className="shrink-0 text-[12px] text-ink-soft hover:text-danger" onClick={() => commit(list.filter((x) => x.id !== l.id))} aria-label="删除主线"><IconClose size={14} /></button>
          </div>
          <input className={inp} value={l.desc ?? ""} maxLength={120} placeholder="长期目标简介（如：稳固储君之位）" onChange={(e) => set(l.id, { desc: e.target.value || undefined })} />
          <p className="text-[10.5px] text-ink-soft">
            {(l.nodes ?? []).filter((n) => !n.optional).length} 必做 · {(l.nodes ?? []).filter((n) => n.optional).length} 可选
          </p>
          {(l.nodes ?? []).map((n, i) => (
            <NodeCard key={n.id} n={n} idx={i} total={(l.nodes ?? []).length} events={events} quests={quests} sides={sides}
              onChange={(x) => setNodes(l, (l.nodes ?? []).map((y) => (y.id === n.id ? x : y)))}
              onMove={(d) => { const a = [...(l.nodes ?? [])]; [a[i], a[i + d]] = [a[i + d], a[i]]; setNodes(l, a); }}
              onDelete={() => setNodes(l, (l.nodes ?? []).filter((y) => y.id !== n.id))} />
          ))}
          <button className={link} onClick={() => setNodes(l, [...(l.nodes ?? []), newNode(dd)])}>＋ 添加节点</button>
        </div>
      ))}
    </div>
  );
}
