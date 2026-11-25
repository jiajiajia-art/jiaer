import type { NpcTimelineEntry } from "../lib/types";
import { sortTimeline } from "../game/npcTimeline";

/* 人物时间线编辑：只写过往经历（自由文字日期或历史 YYYY.MM.DD），全部进入 TA 的记忆。
 * 功能注释：已取消「未来安排 / 伏笔」入口；旧稿里若仍有远期日期条目，运行时仍按日期过滤。 */
const uid = () => `tl_${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 4)}`;

/** 功能注释：角色页会渲染每条人物时间线；非数组直接 .map 会崩成 s.map is not a function，缺 when 再崩 trim */
function timelineRows(value: unknown): NpcTimelineEntry[] {
  let raw: unknown = value;
  if (raw && typeof raw === "object" && !Array.isArray(raw)) {
    const o = raw as Record<string, unknown>;
    const nested = ["entries", "items", "list", "events", "rows"].map((k) => o[k]).find(Array.isArray);
    raw = nested ?? (("when" in o || "text" in o || "place" in o) ? [o] : []);
  } else if (typeof raw === "string" || typeof raw === "number") {
    const text = String(raw).trim();
    raw = text ? [{ text }] : [];
  }
  if (!Array.isArray(raw)) return [];
  return raw.map((row, i) => {
    if (typeof row === "string" || typeof row === "number") return { id: `tl_${i}`, when: "", text: String(row).trim() };
    if (!row || typeof row !== "object") return { id: `tl_${i}`, when: "", text: "" };
    const e = row as Partial<NpcTimelineEntry>;
    const place = e.place != null ? String(e.place).trim() : "";
    return { id: String(e.id ?? `tl_${i}`), when: String(e.when ?? ""), text: String(e.text ?? ""), ...(place ? { place } : {}) };
  });
}

export default function TimelineEditor({ value, onChange, compact }: { value?: NpcTimelineEntry[]; onChange: (v?: NpcTimelineEntry[]) => void; /** @deprecated 过往经历不再按「今天」分状态，保留以免旧调用报错 */ today?: string; compact?: boolean }) {
  const list = timelineRows(value);
  const commit = (n: NpcTimelineEntry[]) => onChange(n.length ? n : undefined);
  const set = (id: string, p: Partial<NpcTimelineEntry>) => commit(list.map((e) => (e.id === id ? { ...e, ...p } : e)));
  const inp = `w-full min-w-0 rounded-lg border border-line bg-paper px-2 ${compact ? "py-1 text-[12px]" : "py-1.5 text-[13px]"} text-ink outline-none placeholder:text-ink-soft/60 focus:border-jade`;
  const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade";

  return (
    <div className="space-y-1.5">
      {list.length === 0 && (
        <p className="text-[11.5px] leading-relaxed text-ink-soft">
          暂无经历。写下 TA 的过往（会进入记忆，扮演时 AI 可引用）。
        </p>
      )}
      {list.map((e) => {
        const when = String(e.when ?? "");
        const bad = !!when.trim() && /^\d{4}[.\-/]\d{1,2}[.\-/]\d{1,2}$/.test(when.trim()) && !/^\d{4}\.\d{2}\.\d{2}$/.test(when.trim());
        return (
          <div key={e.id} className="space-y-1 rounded-xl border border-line bg-paper-2/60 p-2">
            <div className="flex items-center gap-1.5">
              <input
                className={`${inp} w-32 shrink-0 font-mono ${bad ? "!border-danger" : ""}`}
                value={when}
                placeholder="童年 / 2003年"
                onChange={(x) => set(e.id, { when: x.target.value })}
                onBlur={(x) => {
                  const m = /^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/.exec(x.target.value.trim());
                  if (m) set(e.id, { when: `${m[1]}.${m[2].padStart(2, "0")}.${m[3].padStart(2, "0")}` });
                }}
              />
              <input className={inp} value={e.place ?? ""} placeholder="地点（可选）" onChange={(x) => set(e.id, { place: x.target.value || undefined })} />
              <button type="button" className={`${btn} shrink-0`} onClick={() => commit(list.filter((x) => x.id !== e.id))} aria-label="删除这条">删除</button>
            </div>
            <textarea
              className={`${inp} resize-y`}
              rows={compact ? 1 : 2}
              value={e.text}
              placeholder="如：大学时与某人同窗，毕业后因误会断了联系"
              onChange={(x) => set(e.id, { text: x.target.value })}
            />
          </div>
        );
      })}
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={btn} onClick={() => commit([...list, { id: uid(), when: "", text: "" }])}>＋ 添加经历</button>
        {list.length > 1 && <button type="button" className={btn} onClick={() => commit(sortTimeline(list))}>按时间排序</button>}
      </div>
      <p className="text-[10.5px] text-ink-soft">
        时期可用「童年」「大学时」「2003年」等；也可用历史日期 YYYY.MM.DD。条目均作为过往经历写入记忆。
      </p>
    </div>
  );
}
