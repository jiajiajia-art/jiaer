import { useState } from "react";
import { Modal } from "./ui";
import type { ScheduleCatCfg, ScheduleCatId, ScheduleSlot } from "../mods/types";
import { SCHEDULE_CAT_DEFAULTS } from "../game/scheduleCats";
import { liveTerm as T } from "../mods/live";

/* 模组编辑器 · 日程分类：与养成子项联动（课程→学习课程、打工→打工赚钱…）。
 * 勾选养成模块时由 growModules.ensureGrowScheduleCats 写入对应分类；此处改名/排序/隐藏。 */
const inp =
  "w-full min-w-0 rounded-md border border-line bg-paper-2 px-1.5 py-0.5 text-[12px] text-ink placeholder:text-ink-soft/60 focus:border-jade focus:outline-none";
const iconBtn =
  "flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-line bg-paper text-[10.5px] text-ink-soft transition hover:border-jade hover:text-jade disabled:opacity-30";

export default function ModScheduleEditor({
  value,
  onChange,
}: {
  value?: ScheduleSlot;
  onChange: (v?: ScheduleSlot) => void;
  /** 功能注释：本作品当前每个分类下是否有活动；无活动的在局内自动隐藏，编辑器仍列出供改名/排序 */
  active?: Partial<Record<ScheduleCatId, boolean>>;
}) {
  const [adding, setAdding] = useState(false);
  const saved = (value?.cats ?? []).filter((c) => !!c.id);
  const full: ScheduleCatCfg[] = saved;
  const rows = full.map((c, i) => ({ c, i }));

  const commit = (next: ScheduleCatCfg[]) => {
    const clean = next.map(
      (c) =>
        Object.fromEntries(
          Object.entries(c).filter(([, v]) => v !== "" && v !== undefined && v !== false),
        ) as ScheduleCatCfg,
    );
    onChange({ ...value, cats: clean });
  };
  const setAt = (fullIndex: number, p: Partial<ScheduleCatCfg>) =>
    commit(full.map((c, j) => (j === fullIndex ? { ...c, ...p } : c)));
  const moveRow = (rowIndex: number, d: -1 | 1) => {
    const a = rows[rowIndex];
    const b = rows[rowIndex + d];
    if (!a || !b) return;
    const n = [...full];
    [n[a.i], n[b.i]] = [n[b.i], n[a.i]];
    commit(n);
  };

  return (
    <div className="space-y-1.5">
      <p className="rounded-lg border border-line/60 bg-paper-2/50 px-2.5 py-1.5 text-[11px] leading-relaxed text-ink-soft">
        日程分类与上方养成玩法联动：勾选「课程 / 打工 / 休息」会自动挂上对应分类；玩家在局内日程板按这些分类安排活动。
      </p>
      {!rows.length && <p className="py-2 text-[12px] text-ink-soft">还没有分类。请先勾选上方「课程」「打工」或「休息减压」，或点下方手动添加。</p>}
      <ol className="schedule-cat-list space-y-1">
        {rows.map(({ c, i: fullIndex }, i) => {
          const d = SCHEDULE_CAT_DEFAULTS[c.id] ?? { label: () => "新分类", hint: "", color: "#98503d", source: "自定义日程活动" };
          const color = c.color || d.color;
          return (
            <li
              key={c.id}
              className={`schedule-cat-row rounded-lg border bg-paper px-2 py-1.5 transition ${
                c.hidden ? "border-dashed border-line opacity-70" : "border-line"
              }`}
              style={{ boxShadow: `inset 3px 0 0 ${color}` }}
            >
              <div className="flex items-center gap-1.5">
                <span className="w-3 shrink-0 text-center text-[10px] font-bold tabular-nums text-ink-soft">
                  {i + 1}
                </span>
                <label
                  className="relative h-5 w-5 shrink-0 cursor-pointer overflow-hidden rounded-full border border-line"
                  style={{ background: color }}
                  title="分类颜色"
                >
                  <input
                    type="color"
                    aria-label="分类颜色"
                    value={color}
                    onChange={(e) => setAt(fullIndex, { color: e.target.value })}
                    className="absolute inset-0 cursor-pointer opacity-0"
                  />
                </label>
                <input
                  className={`${inp} max-w-[9.5rem] shrink-0 font-semibold sm:max-w-[11rem]`}
                  value={c.label ?? ""}
                  placeholder={d.label((k) => T(k))}
                  onChange={(e) => setAt(fullIndex, { label: e.target.value })}
                  aria-label="分类名称"
                />
                <input
                  className={`${inp} min-w-0 flex-1`}
                  value={c.hint ?? ""}
                  placeholder={d.hint}
                  onChange={(e) => setAt(fullIndex, { hint: e.target.value })}
                  aria-label="分类说明"
                />
                <label className="flex shrink-0 cursor-pointer items-center gap-1 text-[10.5px] font-semibold text-ink-soft">
                  <input
                    type="checkbox"
                    className="h-3 w-3 accent-jade"
                    checked={!c.hidden}
                    onChange={(e) => setAt(fullIndex, { hidden: !e.target.checked })}
                  />
                  显示
                </label>
                {<button type="button" className={iconBtn} aria-label="删除分类" onClick={() => commit(full.filter((x) => x.id !== c.id))}>×</button>}
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === 0}
                  onClick={() => moveRow(i, -1)}
                  aria-label="上移"
                >
                  ↑
                </button>
                <button
                  type="button"
                  className={iconBtn}
                  disabled={i === rows.length - 1}
                  onClick={() => moveRow(i, 1)}
                  aria-label="下移"
                >
                  ↓
                </button>
              </div>
              <p className="mt-0.5 truncate pl-9 text-[10px] leading-snug text-ink-soft" title={d.source}>
                {d.source}
              </p>
            </li>
          );
        })}
      </ol>
      <button type="button" className="ui-btn" onClick={() => setAdding(true)}>＋ 添加分类</button>
      {adding && <Modal title="添加日程分类" onClose={() => setAdding(false)}>
        <div className="grid gap-2">
          {[
            { id: "lesson", label: "课程", hint: "设置课程、学费与等级" },
            { id: "job", label: "打工", hint: "设置收入与解锁条件" },
            { id: "custom", label: "自定义日程", hint: "自己填写活动与效果" },
          ].map((kind) => <button key={kind.id} type="button" className="ui-btn h-auto flex-col items-start p-3 text-left" disabled={kind.id !== "custom" && full.some((cat) => cat.id === kind.id)} onClick={() => {
            commit([...full, { id: kind.id === "custom" ? `custom_${crypto.randomUUID()}` : kind.id, label: kind.label }]);
            setAdding(false);
          }}><span className="font-bold">{kind.label}</span><span className="text-[12px] text-ink-soft">{kind.hint}</span></button>)}
        </div>
      </Modal>}
    </div>
  );
}
