import { useMemo, useState } from "react";
import { useGame } from "../store/gameCtx";
import { dayDateLabel, weekdayName } from "../game/logic";
import { IconStar } from "../lib/icons";
import { ChangeChips, Segments, TurnActions } from "./StoryTab";
import type { Turn } from "../lib/types";

/* 剧情志「回看」页签：按有剧情记录的日期选看当日正文；单篇留存与导出也在这里。 */

const KIND_LABEL: Record<string, string> = { spot: "点位事件", quest: "支线", note: "地点备注" };

type Section = "days" | "journal";

function turnDay(t: Turn): number | null {
  return typeof t.day === "number" && Number.isFinite(t.day) ? t.day : null;
}

export default function StoryReplayPanel({ initialEntryId }: { initialEntryId?: string | null } = {}) {
  const { game, toggleFav, removeJournal, exportJournal } = useGame();
  const journal = game?.journal ?? [];
  const favCount = journal.filter((e) => e.fav).length;
  const [section, setSection] = useState<Section>(initialEntryId ? "journal" : "days");
  const [readId, setReadId] = useState<string | null>(initialEntryId ?? null);

  const dayGroups = useMemo(() => {
    if (!game) return [] as { day: number; label: string; turns: Turn[] }[];
    const map = new Map<number, Turn[]>();
    let undated: Turn[] = [];
    for (const t of game.story) {
      if (t.role !== "ai" || t.error) continue;
      const d = turnDay(t);
      if (d == null) { undated.push(t); continue; }
      const list = map.get(d);
      if (list) list.push(t);
      else map.set(d, [t]);
    }
    const rows = [...map.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([day, turns]) => ({
        day,
        label: `${dayDateLabel(day)} ${weekdayName(day)}`,
        turns,
      }));
    // 功能注释：老档回合可能没有 day，归到「未标注日期」仍可回看
    if (undated.length) {
      rows.push({ day: -1, label: "未标注日期", turns: undated });
    }
    return rows;
  }, [game]);

  const [pickDay, setPickDay] = useState<number | null>(null);
  const activeDay = pickDay ?? dayGroups[dayGroups.length - 1]?.day ?? null;
  const activeGroup = dayGroups.find((g) => g.day === activeDay) ?? null;
  const latestAiId = useMemo(() => {
    if (!game) return null;
    const ai = game.story.filter((t) => t.role === "ai" && !t.error);
    return ai[ai.length - 1]?.id ?? null;
  }, [game]);

  if (!game) return null;

  return (
    <div className="space-y-3 pb-2">
      <div className="ui-card grid grid-cols-2 gap-0.5 p-0.5">
        {([["days", "按日回看", dayGroups.length], ["journal", "单篇留存", journal.length]] as const).map(([id, label, n]) => {
          const on = section === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              aria-pressed={on}
              className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[13px] transition ${on ? "bg-coral/10 font-bold text-ink ring-1 ring-coral/25" : "font-medium text-ink-soft/70 hover:text-ink"}`}
            >
              {label}
              {n ? <span className={`min-w-[16px] rounded-full px-1 text-[10px] font-bold leading-4 tabular-nums ${on ? "bg-coral/20 text-coral" : "bg-ink-soft/10 text-ink-soft"}`}>{n}</span> : null}
            </button>
          );
        })}
      </div>

      {section === "days" && (
        <div className="space-y-2.5">
          {dayGroups.length === 0 ? (
            <p className="ui-card px-4 py-7 text-center text-[12.5px] leading-relaxed text-ink-soft">
              暂无可回看的剧情<br />
              <span className="mt-1 block text-[11.5px] text-ink-soft/80">推进剧情后，有记录的日期会出现在这里</span>
            </p>
          ) : (
            <>
              <nav aria-label="有剧情的日期" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                {dayGroups.map((g) => {
                  const on = g.day === activeDay;
                  return (
                    <button
                      key={g.day}
                      type="button"
                      onClick={() => setPickDay(g.day)}
                      aria-current={on ? "page" : undefined}
                      className={`ui-chip shrink-0 ${on ? "!border-jade !bg-jade/12 !text-jade font-bold" : ""}`}
                    >
                      {g.label}
                      <span className="tabular-nums opacity-70">{g.turns.length}</span>
                    </button>
                  );
                })}
              </nav>

              {activeGroup && (
                <div className="ui-card p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-[12px] font-bold text-ink">{activeGroup.label}</span>
                    <span className="text-[10.5px] text-ink-soft">共 {activeGroup.turns.length} 段 · 支持回溯</span>
                  </div>
                  <div className="space-y-3">
                    {activeGroup.turns.map((t) => (
                      <div key={t.id} className="border-t border-line/50 pt-3 first:border-t-0 first:pt-0">
                        <Segments segments={t.segments} npcs={game.npcs} playerAvatar={game.player.avatar} playerName={game.player.name} plain />
                        <ChangeChips changes={t.changes} />
                        <TurnActions turnId={t.id} latest={t.id === latestAiId} />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {section === "journal" && (
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center gap-2 px-0.5">
            <span className="text-[12px] text-ink-soft">共 <b className="text-ink">{journal.length}</b> 篇 · 收藏 <b className="text-jade-deep">{favCount}</b></span>
            <div className="ml-auto flex gap-1.5">
              <button type="button" onClick={() => exportJournal(true)} className="ui-btn ui-btn-sm ui-btn-soft">
                导出收藏
              </button>
              <button type="button" onClick={() => exportJournal(false)} className="ui-btn ui-btn-sm">
                导出全部
              </button>
            </div>
          </div>

          {journal.length === 0 && (
            <p className="ui-card px-4 py-7 text-center text-[12.5px] leading-relaxed text-ink-soft">
              暂无留存剧情<br />
              <span className="mt-1 block text-[11.5px] text-ink-soft/80">触发点位或支线后，会独立收进这里</span>
            </p>
          )}

          {journal.map((e) => {
            const open = readId === e.id;
            return (
              <div key={e.id} className={`ui-card overflow-hidden transition ${e.fav ? "border-gold/45 ring-1 ring-gold/20" : ""}`}>
                <div className="flex items-start gap-2 px-3.5 py-3">
                  <button
                    type="button"
                    onClick={() => toggleFav(e.id)}
                    aria-label={e.fav ? "取消收藏" : "收藏"}
                    className={`mt-0.5 shrink-0 text-[17px] leading-none transition ${e.fav ? "text-gold" : "text-ink-soft/40 hover:text-gold"}`}
                  >
                    {e.fav ? <IconStar size={14} /> : <IconStar size={14} className="opacity-30" />}
                  </button>
                  <button type="button" onClick={() => setReadId(open ? null : e.id)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13.5px] font-bold text-ink">{e.title}</span>
                    <span className="mt-0.5 block truncate text-[11px] text-ink-soft">
                      {KIND_LABEL[e.kind] ?? e.kind}{e.location ? ` · ${e.location}` : ""}{e.when ? ` · ${e.when}` : ""}
                    </span>
                    {e.summary && (
                      <span className="mt-1 block line-clamp-2 text-[12px] leading-relaxed text-ink/80">{e.summary}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => removeJournal(e.id)}
                    aria-label="删除"
                    className="ui-btn ui-btn-sm mt-0.5 shrink-0 !px-2 !py-1 text-[11px] text-ink-soft hover:text-danger"
                  >
                    删除
                  </button>
                </div>
                {open && (
                  <div className="border-t border-line/50 px-3.5 py-3">
                    {e.annotation && <p className="mb-2 text-[11.5px] italic text-ink-soft">{e.annotation}</p>}
                    {e.summary && (
                      <p className="mb-2 rounded-xl border border-coral/20 bg-coral/[0.06] px-2.5 py-2 text-[12.5px] leading-relaxed text-ink">
                        <span className="mr-1 font-bold text-coral">总结</span>{e.summary}
                      </p>
                    )}
                    <ChangeChips changes={e.changes} />
                    <p className="story-prose mt-2 whitespace-pre-wrap text-[13px] leading-relaxed text-ink/90">{e.text || e.seed}</p>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
