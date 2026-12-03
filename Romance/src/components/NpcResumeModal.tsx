import { useMemo, useState } from "react";
import { useGame } from "../store/gameCtx";
import { MOVIE_TITLES, companyMeta, resumeOf, type ResumeEvent } from "../worlds/star2005/content";
import { ProfileGroup, ResumeTimeline } from "./personFields";
import { Modal } from "./ui";

/* ═══════════════ 履历弹窗：静态生平（可筛选）+ 游戏内互动记录 ═══════════════
 * 生平履历取自内容池，只读、确定性——筛选只做前端过滤，不产生任何新事件、不调用 AI。 */
/* 艺人履历：出道 + 代表作按年份铺开（确定性派生） */
function starResume(st: { dir: string; companyId: string; debutYear?: number; works?: number[] }): ResumeEvent[] {
  const debut = st.debutYear ?? 2005;
  const works = [...new Set((st.works ?? []).map((w) => MOVIE_TITLES[w % MOVIE_TITLES.length]))];
  return [
    { year: debut, type: "出道", title: `以${st.dir}身份出道，签约${companyMeta(st.companyId).name}` },
    ...works.map((t, i) => ({ year: Math.min(2005, debut + i + 1), type: "作品", title: `主演《${t}》` })),
  ];
}

export default function NpcResumeModal({ name, pid, onClose }: { name: string; pid: string; onClose: () => void }) {
  const { game } = useGame();
  const npc = game?.npcs.find((n) => n.id === pid);
  const star = game?.sim.npcs?.find((n) => n.id === pid);
  const interactions = npc?.interactions ?? [];
  const all = [...resumeOf(pid), ...(star ? starResume(star) : [])];
  const known = all.filter((e) => !e.hidden); // hidden=后台存在但玩家尚未得知
  const hiddenCount = all.length - known.length;
  const [year, setYear] = useState<string>("all");
  const [month, setMonth] = useState<string>("all");
  const [type, setType] = useState<string>("all");

  const years = useMemo(() => Array.from(new Set(known.map((e) => e.year))).sort((a, b) => a - b), [known]);
  const months = useMemo(() => Array.from(new Set(known.filter((e) => e.month != null).map((e) => e.month!))).sort((a, b) => a - b), [known]);
  const types = useMemo(() => Array.from(new Set(known.map((e) => e.type))), [known]);

  const filtered = useMemo(() => {
    const list = known.filter(
      (e) =>
        (year === "all" || e.year === Number(year)) &&
        (month === "all" || e.month === Number(month)) &&
        (type === "all" || e.type === type),
    );
    return list.slice().sort((a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0));
  }, [known, year, month, type]);

  const filtering = year !== "all" || month !== "all" || type !== "all";
  const selCls = "rounded-sm border border-dashed border-line bg-paper px-2 py-1 text-[12px] text-ink transition hover:border-jade/60";

  return (
    <Modal panelClassName="ui-dialog-game npc-tab" title={`${npc?.name ?? star?.name ?? name} · 履历与互动`} onClose={onClose}>
      {/* 功能注释：生平与互动分两块，中间多留空，避免两张卡贴在一起 */}
      <div className="space-y-10">
        <ProfileGroup title={`生平履历 · ${filtered.length} 条`}>
          {all.length === 0 ? <ResumeTimeline items={[]} /> : (
            <>
              <div className="flex flex-wrap gap-2 pt-2">
                <select value={year} onChange={(e) => setYear(e.target.value)} className={selCls} aria-label="按年份筛选">
                  <option value="all">全部年份</option>
                  {years.map((y) => <option key={y} value={y}>{y} 年</option>)}
                </select>
                <select value={month} onChange={(e) => setMonth(e.target.value)} className={selCls} aria-label="按月份筛选">
                  <option value="all">全部月份</option>
                  {months.map((m) => <option key={m} value={m}>{m} 月</option>)}
                </select>
                <select value={type} onChange={(e) => setType(e.target.value)} className={selCls} aria-label="按类型筛选">
                  <option value="all">全部类型</option>
                  {types.map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <ResumeTimeline
                items={filtered.map((e) => ({ year: `${e.year}${e.month ? `.${e.month}` : ""}`, title: `${e.title}${e.type ? ` · ${e.type}` : ""}`, detail: e.detail }))}
                empty="该筛选下没有记录。"
              />
              {hiddenCount > 0 && !filtering && (
                <p className="border-t border-dashed border-line/60 py-2 text-[11.5px] text-ink-soft/70">尚未得知 · 还有 {hiddenCount} 段往事，等你与 TA 相知更深后揭晓。</p>
              )}
            </>
          )}
        </ProfileGroup>

        <ProfileGroup title={`互动记录 · ${interactions.length} 条`}>
          <ResumeTimeline items={[...interactions].reverse().map((it) => ({ year: it.time, title: it.text }))} empty="尚无互动。" />
        </ProfileGroup>
      </div>
    </Modal>
  );
}
