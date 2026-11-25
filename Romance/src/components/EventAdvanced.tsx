/* 事件编辑器的细化设定：触发类型 / 「且 · 或」条件组 */
import type { CondGroup, EventTrigger, FixedEvent } from "../lib/types";
import { CondRow, useDraftDefaults, type QuestOpt } from "./FixedEventsPanel";
import { useDraftRefs } from "./draftRefsContext";
import type { DraftRefs } from "../lib/draftRefs";
import { LIVE_LOCATIONS as LOCATIONS, LIVE_PEOPLE as PEOPLE, LIVE_ITEMS as ITEMS } from "../mods/registry";
import { TRIGGER_LABEL } from "../game/eventTriggers";
import AudioPicker from "./AudioPicker";
import ModExportPicker, { FilterEditor, exportOptions, firstExport } from "./ModExportPicker";

const sel = "rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12.5px] text-ink";
const num = "w-16 rounded-lg border border-line bg-paper-2 px-2 py-1 text-[12.5px] tabular-nums text-ink";
const link = "text-[11.5px] font-semibold text-jade hover:underline";
const hint = "mt-1 text-[11px] leading-snug text-ink-soft";

function MatchSwitch({ value, onChange }: { value?: "all" | "any"; onChange: (v: "all" | "any") => void }) {
  return (
    <span className="inline-flex rounded-full border border-line p-0.5 text-[11px] font-bold">
      {(["all", "any"] as const).map((m) => (
        <button key={m} type="button" onClick={() => onChange(m)} aria-pressed={(value ?? "all") === m}
          className={`rounded-full px-2 py-0.5 transition ${(value ?? "all") === m ? "bg-jade text-white" : "text-ink-soft"}`}>{m === "all" ? "且 · 全部满足" : "或 · 任一满足"}</button>
      ))}
    </span>
  );
}

/* 一个条件组 */
export function GroupEditor({ g, events, selfId, quests, sides, onChange, onDelete, title }: { g: CondGroup; events: FixedEvent[]; selfId: string; quests?: QuestOpt[]; sides?: QuestOpt[]; onChange: (g: CondGroup) => void; onDelete?: () => void; title?: string }) {
  const dd = useDraftDefaults();
  return (
    <div className="space-y-1.5 rounded-xl border border-dashed border-line p-2">
      <div className="flex flex-wrap items-center gap-2">
        {title && <span className="text-[11.5px] font-bold text-ink">{title}</span>}
        <MatchSwitch value={g.match} onChange={(match) => onChange({ ...g, match })} />
        {onDelete && <button type="button" onClick={onDelete} className="ml-auto text-[11.5px] font-semibold text-danger">删除此组</button>}
      </div>
      {g.conds.map((c, i) => (
        <CondRow key={i} c={c} events={events} selfId={selfId} quests={quests} sides={sides} onChange={(x) => onChange({ ...g, conds: g.conds.map((y, j) => (j === i ? x : y)) })} onDelete={() => onChange({ ...g, conds: g.conds.filter((_, j) => j !== i) })} />
      ))}
      <button type="button" className={link} onClick={() => onChange({ ...g, conds: [...g.conds, dd.cond("metric")] })}>＋ 条件</button>
    </div>
  );
}

/* 基础条件的组合方式 + 额外条件组（组与组之间为「且」） */
export function CondLogic({ x, events, selfId, quests, sides, onChange }: { x: { condMatch?: "all" | "any"; condGroups?: CondGroup[]; conds?: unknown[] }; events: FixedEvent[]; selfId: string; quests?: QuestOpt[]; sides?: QuestOpt[]; onChange: (p: { condMatch?: "all" | "any"; condGroups?: CondGroup[] }) => void }) {
  const dd = useDraftDefaults();
  const groups = x.condGroups ?? [];
  return (
    <div className="space-y-2">
      {(x.conds?.length ?? 0) > 1 && <div className="flex items-center gap-2 text-[11.5px] text-ink-soft">上面的条件之间：<MatchSwitch value={x.condMatch} onChange={(m) => onChange({ condMatch: m === "all" ? undefined : m })} /></div>}
      {groups.map((g, i) => (
        <GroupEditor key={i} g={g} events={events} selfId={selfId} quests={quests} sides={sides} title={`且 条件组 ${i + 1}`}
          onChange={(ng) => onChange({ condGroups: groups.map((y, j) => (j === i ? ng : y)) })}
          onDelete={() => { const n = groups.filter((_, j) => j !== i); onChange({ condGroups: n.length ? n : undefined }); }} />
      ))}
      <button type="button" className={link} onClick={() => onChange({ condGroups: [...groups, { match: "any", conds: [dd.cond("metric")] }] })}>＋ 条件组（如「A 或 B」，与上面的条件同时成立）</button>
    </div>
  );
}

/* 功能注释：refs 传入（模组编辑器）时地点/人物/物品只取本作品，没有就留空不预选；缺省才读当前生效世界 */
const defaultTrigger = (k: EventTrigger["kind"], events: FixedEvent[], refs?: DraftRefs | null): EventTrigger | undefined => {
  switch (k) {
    case "enter": return { kind: "enter", room: refs ? refs.rooms[0]?.id ?? "" : LOCATIONS[0]?.id ?? "" };
    case "action": return { kind: "action", text: "" };
    case "choice": { const e = events.find((x) => x.choices?.length); return { kind: "choice", event: e?.id ?? "", choice: e?.choices?.[0]?.id ?? "" }; }
    case "rel": return { kind: "rel", npc: refs ? refs.people[0]?.id ?? "" : PEOPLE[0]?.id ?? "", delta: 5 };
    case "item": return { kind: "item", item: refs ? refs.items[0]?.id ?? "" : ITEMS[0]?.id ?? "" };
    case "round": return { kind: "round", every: 10 };
    case "audio": return { kind: "audio", on: "ended" };
    case "modEvent": { const x = firstExport("events"); return { kind: "modEvent", mod: x?.mod ?? "", event: x?.id ?? "" }; }
    default: return undefined;
  }
};

export function TriggerEditor({ ev, events, onChange }: { ev: FixedEvent; events: FixedEvent[]; onChange: (t?: EventTrigger) => void }) {
  const t = ev.trigger;
  // 功能注释：编辑器内触发器的地点/人物/道具下拉只读当前表单
  const draftRefs = useDraftRefs();
  const roomOpts = draftRefs ? draftRefs.rooms : LOCATIONS.map((l) => ({ id: l.id, name: l.name }));
  const peopleOpts = draftRefs ? draftRefs.people : PEOPLE.map((p) => ({ id: p.id, name: p.name }));
  const itemOpts = draftRefs ? draftRefs.items : ITEMS.map((i) => ({ id: i.id, name: i.name }));
  const withChoices = events.filter((x) => x.id !== ev.id && x.choices?.length);
  // 功能注释：没有 MOD 导出事件接口时不展示「MOD 事件」；旧档已选中的仍保留以便改回
  const hasModEvents = exportOptions("events").length > 0;
  const triggerKinds = (Object.keys(TRIGGER_LABEL) as EventTrigger["kind"][]).filter(
    (k) => k !== "modEvent" || hasModEvents || t?.kind === "modEvent",
  );
  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <select
          className={sel}
          value={t?.kind ?? "auto"}
          onChange={(e) => {
            const k = e.target.value as EventTrigger["kind"];
            // 功能注释：切到 MOD 事件但当前无导出时，退回时间自动，避免空接口占位
            if (k === "modEvent" && !hasModEvents) { onChange(undefined); return; }
            onChange(defaultTrigger(k, withChoices, draftRefs));
          }}
          aria-label="触发类型"
        >
          {triggerKinds.map((k) => <option key={k} value={k}>{TRIGGER_LABEL[k]}</option>)}
        </select>
        {t?.kind === "enter" && (
          <select className={sel} value={t.room} onChange={(e) => onChange({ ...t, room: e.target.value })} aria-label="地点">
            {!roomOpts.some((l) => l.id === t.room) && <option value={t.room}>{t.room ? `已失效：${t.room}` : "（请选择）"}</option>}
            {roomOpts.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        )}
        {t?.kind === "action" && <input className={`${sel} w-48`} value={t.text} placeholder="行动包含的文字，如：去某个地点" onChange={(e) => onChange({ ...t, text: e.target.value })} />}
        {t?.kind === "choice" && (<>
          <select className={sel} value={t.event} onChange={(e) => { const x = withChoices.find((y) => y.id === e.target.value); onChange({ ...t, event: e.target.value, choice: x?.choices?.[0]?.id ?? "" }); }} aria-label="事件">
            {!withChoices.some((x) => x.id === t.event) && <option value={t.event}>{withChoices.length ? "（选择事件）" : "（还没有带选项的事件）"}</option>}
            {withChoices.map((x) => <option key={x.id} value={x.id}>{x.name || "（未命名）"}</option>)}
          </select>
          <select className={sel} value={t.choice} onChange={(e) => onChange({ ...t, choice: e.target.value })} aria-label="选项">
            {(withChoices.find((x) => x.id === t.event)?.choices ?? []).map((c) => <option key={c.id} value={c.id}>{c.label || c.id}{c.hidden ? "（隐藏）" : ""}</option>)}
          </select>
        </>)}
        {t?.kind === "rel" && (<>
          <select className={sel} value={t.npc} onChange={(e) => onChange({ ...t, npc: e.target.value })} aria-label="人物">
            {!peopleOpts.some((p) => p.id === t.npc) && <option value={t.npc}>{t.npc ? `已失效：${t.npc}` : "（请选择）"}</option>}
            {peopleOpts.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className={sel} value={t.delta < 0 ? "down" : "up"} onChange={(e) => onChange({ ...t, delta: (e.target.value === "down" ? -1 : 1) * Math.abs(t.delta || 5) })}>
            <option value="up">上升至少</option><option value="down">下降至少</option>
          </select>
          <input type="number" min={1} className={num} value={Math.abs(t.delta)} onChange={(e) => onChange({ ...t, delta: Math.sign(t.delta || 1) * Math.max(1, Math.abs(Number(e.target.value)) || 1) })} />
        </>)}
        {t?.kind === "item" && (
          <select className={sel} value={t.item} onChange={(e) => onChange({ ...t, item: e.target.value })} aria-label="道具">
            {!itemOpts.some((i) => i.id === t.item) && <option value={t.item}>{t.item ? `已失效：${t.item}` : "（请选择）"}</option>}
            {itemOpts.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}
          </select>
        )}
        {t?.kind === "modEvent" && hasModEvents && (<>
          <ModExportPicker kind="events" mod={t.mod} id={t.event} onChange={(mod, event) => onChange({ kind: "modEvent", mod, event })} />
          <FilterEditor params={exportOptions("events").find((o) => o.mod === t.mod && o.id === t.event)?.params ?? []} value={t.filter} onChange={(filter) => onChange({ ...t, filter })} />
        </>)}
        {t?.kind === "modEvent" && !hasModEvents && (
          <button type="button" className={link} onClick={() => onChange(undefined)}>改回时间自动</button>
        )}
        {t?.kind === "audio" && (<>
          <select className={sel} value={t.on} onChange={(e) => onChange({ ...t, on: e.target.value as typeof t.on })} aria-label="音频信号">
            <option value="ended">播放结束</option><option value="fadeIn">淡入完成</option><option value="fadeOut">淡出完成</option>
          </select>
          <AudioPicker value={t.id} empty="（任意音频）" className={sel} onChange={(id) => onChange({ ...t, id })} />
        </>)}
        {t?.kind === "round" && (
          <span className="flex flex-wrap items-center gap-1 text-[12.5px] text-ink-soft">
            <select className={sel} value={t.at ? "at" : "every"} onChange={(e) => onChange(e.target.value === "at" ? { kind: "round", at: t.every || 10 } : { kind: "round", every: t.at || 10 })}>
              <option value="every">每隔</option><option value="at">第</option>
            </select>
            <input type="number" min={1} className={num} value={t.at ?? t.every ?? 1} onChange={(e) => { const n = Math.max(1, Math.round(Number(e.target.value)) || 1); onChange(t.at ? { kind: "round", at: n } : { kind: "round", every: n }); }} />
            轮{t.at ? "时" : "一次"}
          </span>
        )}
      </div>
      {!(!t || t.kind === "auto") && (
        <p className={hint}>
          {t.kind === "round" ? "按主线对话轮数计（每次 AI 回复算一轮）。"
            : t.kind === "rel" ? "两次检查之间（通常是一回合）关系的变化量。"
            : t.kind === "action" ? "主角行动落地且内容含这段文字时。"
            : t.kind === "audio" ? "播放器发出该信号时（循环曲无「播放结束」）。"
            : t.kind === "modEvent" ? "该 MOD 广播此导出事件时；关闭后不再触发。"
            : "在那一刻判定一次。"}
          {" 仍需满足下方时间与条件。"}
        </p>
      )}
    </div>
  );
}
