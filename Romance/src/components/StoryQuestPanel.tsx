import { noticeDaysLeft } from "../lib/eventNotices";
import { spotName } from "../game/mapedits";
import { feature, LIVE_LOCATIONS } from "../mods/registry";
import { IconStar } from "../lib/icons";
import { useEffect, useState } from "react";
import { firedOf } from "../game/mapedits";
import { useGame } from "../store/gameCtx";
import { SIDEQUESTS } from "../worlds/star2005/content";
import { dayDateLabel } from "../game/logic";
import { homeMainQuest } from "../lib/homeMainQuest";
import { condBrief } from "./ruleText";
import { storylineBrief } from "../game/fixedEvents";
import { getWorldSidelines, getWorldStorylines, getWorldEventDates } from "../mods/registry";
import { SIDE_STATE_LABEL, visibleSidelines } from "../lib/sidelines";
import type { SideState } from "../lib/types";

/* 剧情志：主线 / 支线 / 回顾。主线与顶栏同一数据源。 */

type View = "main" | "side" | "journal";
const go = (tab: string) => window.dispatchEvent(new CustomEvent("star:navtab", { detail: tab }));
const openReplay = (entryId?: string) =>
  window.dispatchEvent(new CustomEvent("star:replay-open", { detail: entryId ? { entryId } : undefined }));

function Status({ k }: { k: "doing" | "done" | "lock" }) {
  const m = {
    doing: ["进行中", "bg-coral/12 text-coral ring-coral/25", "bg-coral animate-pulse"],
    done: ["已完成", "bg-jade/10 text-jade-deep ring-jade/20", "bg-jade"],
    lock: ["未解锁", "bg-paper-2 text-ink-soft/80 ring-line", "bg-ink-soft/40"],
  }[k];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10.5px] font-semibold ring-1 ${m[1]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${m[2]}`} />{m[0]}
    </span>
  );
}

const SIDE_TONE: Record<SideState, string> = {
  pending: "bg-paper-2 text-ink-soft/80 ring-line",
  active: "bg-coral/12 text-coral ring-coral/25",
  done: "bg-jade/10 text-jade-deep ring-jade/20",
  failed: "bg-ink-soft/10 text-ink-soft ring-line",
};

export default function StoryQuestPanel({ onNavigate }: { onNavigate?: () => void } = {}) {
  const { game, playEventNotice, simMove, busy } = useGame();
  const [moveNote, setMoveNote] = useState<{ id: string; text: string } | null>(null);
  // 功能注释：点「前往」后等主角真的到了发生地，再回主界面让玩家在地点里点「!」触发
  const [pendingRoom, setPendingRoom] = useState<string | null>(null);
  const curRoom = game?.sim.room;
  useEffect(() => {
    if (!pendingRoom || curRoom !== pendingRoom) return;
    setPendingRoom(null);
    setMoveNote(null);
    onNavigate?.();
    go("home");
  }, [curRoom, pendingRoom, onNavigate]);
  const [sidePage, setSidePage] = useState(0);
  const [view, setView] = useState<View>("main");
  if (!game) return null;

  const s = game.sim;
  const journal = game.journal ?? [];
  const doneQuests = new Set(firedOf(game, "quest"));
  const triggered = SIDEQUESTS.filter((x) => doneQuests.has(x.id));
  const hiddenCount = SIDEQUESTS.length - triggered.length;
  const SIDE_ORDER: Record<SideState, number> = { active: 0, done: 1, failed: 2, pending: 3 };
  const sides = visibleSidelines(getWorldSidelines(), s).sort((a, b) => SIDE_ORDER[a.state] - SIDE_ORDER[b.state]);
  const notices = [...(game.eventNotices ?? [])].reverse();
  const openNotices = notices.filter((n) => n.status === "open");
  const pastNotices = notices.filter((n) => n.status !== "open").slice(0, 12);
  const sideCount = openNotices.length + triggered.length + sides.filter((x) => x.state !== "pending").length;
  const mainQuest = homeMainQuest(s, getWorldStorylines(), dayDateLabel(s.day ?? 0), getWorldEventDates());
  const mainLineName = mainQuest?.lineName ?? (getWorldStorylines().find((l) => l.enabled !== false && l.name?.trim())?.name?.trim() || "主线");
  const mainStatus = game.ended ? "已完成" : "进行中";
  const showCareerStats = feature("career");
  const stats = !showCareerStats ? [] : [
    { label: "名气", v: s.fame, tone: "var(--coral)" },
    { label: "口碑", v: s.reputation, tone: "var(--jade)" },
    { label: "作品", v: s.works, tone: "var(--gold)" },
  ];
  return (
    <div className="quest-album w-full">
      <div className="quest-album-layout mx-auto max-w-lg space-y-3 px-1 pb-1 pt-0.5 sm:px-0">
        <div className="quest-album-nav grid grid-cols-3 gap-1 rounded-2xl border border-line/70 bg-paper-2/70 p-1" role="tablist" aria-label="剧情志分类">
          {([["main", "主线", 0], ["side", "支线", sideCount], ["journal", "回顾", journal.length]] as const).map(([id, label, n]) => {
            const on = view === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setView(id)}
                className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-[13px] transition ${
                  on
                    ? "bg-paper font-bold text-ink shadow-[0_4px_14px_-10px_color-mix(in_srgb,var(--coral)_55%,transparent)] ring-1 ring-coral/20"
                    : "font-medium text-ink-soft hover:text-ink"
                }`}
              >
                {label}
                {n ? (
                  <span className={`min-w-[1.1rem] rounded-full px-1 text-center text-[10px] font-bold leading-4 tabular-nums ${on ? "bg-coral/15 text-coral" : "bg-ink-soft/10 text-ink-soft"}`}>
                    {n}
                  </span>
                ) : null}
              </button>
            );
          })}
        </div>

        {view === "main" && (
          <article className="overflow-hidden rounded-2xl border border-line/80 bg-gradient-to-b from-paper via-paper to-paper-2/40 shadow-[0_10px_28px_-22px_color-mix(in_srgb,var(--ink)_35%,transparent)]">
            <header className="relative border-b border-line/50 px-4 pb-3 pt-3.5">
              <span aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(90%_80%_at_0%_0%,color-mix(in_srgb,var(--coral)_12%,transparent)_0%,transparent_55%)]" />
              <div className="relative flex items-start gap-2">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-semibold tracking-[0.14em] text-ink-soft">MAIN QUEST</p>
                  <h3 className="mt-0.5 text-[17px] font-bold leading-snug tracking-wide text-ink">{mainLineName}</h3>
                </div>
                {mainQuest ? <Status k={game.ended ? "done" : "doing"} /> : null}
              </div>
              {mainQuest && mainQuest.total > 0 ? (
                <div className="relative mt-3 flex min-w-0 items-center gap-2.5" aria-label="章节进度">
                  {mainQuest.total <= 12 ? (
                    <div className="flex min-w-0 flex-1 gap-1">
                      {Array.from({ length: mainQuest.total }, (_, k) => (
                        <span key={k} className={`h-1.5 flex-1 rounded-full ${k < mainQuest.done ? "bg-coral" : k === mainQuest.done ? "bg-coral/40" : "bg-line/70"}`} />
                      ))}
                    </div>
                  ) : (
                    <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-line/70">
                      <span className="block h-full rounded-full bg-coral" style={{ width: `${Math.round((mainQuest.done / mainQuest.total) * 100)}%` }} />
                    </div>
                  )}
                  <span className="shrink-0 text-[11.5px] tabular-nums text-ink-soft">
                    {Math.min(mainQuest.done + 1, mainQuest.total)} / {mainQuest.total}
                  </span>
                </div>
              ) : null}
            </header>

            <div className="space-y-3 px-4 py-3.5">
              <section className={mainQuest ? "rounded-xl border border-coral/20 bg-coral/[0.04] px-3 py-2.5" : "rounded-xl border border-dashed border-line/80 bg-paper-2/40 px-3 py-3"}>
                {(() => {
                  const q = mainQuest;
                  if (q) {
                    return (
                      <>
                        <p className="text-[15px] font-bold leading-snug text-ink">{q.stepName || q.lineName}</p>
                        {q.waitLabel ? <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">{q.waitLabel}</p> : null}
                        {q.stepDesc ? <p className="mt-1.5 text-[13px] leading-[1.7] text-ink-soft">{q.stepDesc}</p> : null}
                      </>
                    );
                  }
                  const brief = storylineBrief(s).trim();
                  if (brief) return <p className="whitespace-pre-line text-[12.5px] leading-relaxed text-ink-soft">{brief}</p>;
                  if (getWorldStorylines().some((l) => l.enabled !== false && l.nodes?.length)) {
                    return <p className="text-[12.5px] leading-relaxed text-ink-soft">{mainStatus === "已完成" ? "主线已全部完成。" : "主线进行中，留意剧情推进。"}</p>;
                  }
                  return <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">创作者尚未配置，剧情可自由推进。</p>;
                })()}
              </section>

              {stats.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {stats.map((x) => (
                    <div key={x.label} className="rounded-xl border border-line/60 bg-paper-2/50 px-2.5 py-2 text-center">
                      <p className="text-[18px] font-bold leading-tight text-ink tabular-nums">{x.v}</p>
                      <p className="mt-0.5 flex items-center justify-center gap-1 text-[11px] text-ink-soft">
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: x.tone }} />
                        {x.label}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {!!mainQuest?.conds.length && (
                <section className="rounded-xl border border-line/70 bg-paper-2/45 px-3 py-2.5">
                  <p className="text-[11.5px] font-bold tracking-wide text-ink-soft">完成条件</p>
                  <ul className="mt-1.5 space-y-1 text-[12.5px] leading-relaxed text-ink">
                    {mainQuest.conds.map((condition, i) => (
                      <li key={i} className="flex gap-1.5">
                        <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-coral/70" aria-hidden />
                        <span>{condBrief(condition, game.fixedEvents ?? [])}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </article>
        )}

        {view === "side" && (
          <div className="space-y-2.5">
            {(openNotices.length > 0 || pastNotices.length > 0) && (
              <section className="space-y-2">
                <p className="px-0.5 text-[11px] font-bold tracking-[0.14em] text-ink-soft">特殊事件</p>
                {openNotices.map((n) => {
                  const left = noticeDaysLeft(n, s.day ?? 0);
                  const place = n.room ? spotName(game, n.room) || LIVE_LOCATIONS.find((l) => l.id === n.room)?.name : undefined;
                  return (
                    <div key={n.id} className="flex items-center gap-3 rounded-2xl border border-coral/30 bg-paper px-3.5 py-3 shadow-sm">
                      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-coral text-[14px] font-black text-white">!</span>
                      <div className="min-w-0 flex-1">
                        <b className="block truncate text-[14px] text-ink">{n.name}</b>
                        {n.summary && n.summary !== n.name && <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-ink-soft">{n.summary}</p>}
                        <p className="mt-1 text-[11px] font-semibold text-coral">
                          {left != null ? `剩 ${left} 天` : "不限时"}{place ? ` · ${n.room === s.room ? "就在这里" : `去「${place}」触发`}` : ""}
                        </p>
                        {moveNote?.id === n.id && <p className="mt-1 text-[11px] text-danger">{moveNote.text}</p>}
                      </div>
                      {!n.room || n.room === s.room ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => { playEventNotice(n.id); onNavigate?.(); }}
                          className="ui-btn ui-btn-sm shrink-0 border-transparent bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] font-bold text-white disabled:opacity-50"
                        >
                          展开
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setPendingRoom(n.room!);
                            const msgs = simMove(n.room!);
                            setMoveNote({ id: n.id, text: msgs.join(" ") || "暂时去不了那里。" });
                          }}
                          className="ui-btn ui-btn-sm shrink-0"
                        >
                          前往
                        </button>
                      )}
                    </div>
                  );
                })}
                {pastNotices.map((n) => (
                  <div key={n.id} className="flex items-center gap-3 rounded-2xl border border-line/70 bg-paper/80 px-3.5 py-2.5 opacity-60">
                    <div className="min-w-0 flex-1">
                      <b className="block truncate text-[13px] text-ink-soft">{n.name}</b>
                      {n.summary && n.summary !== n.name && <p className="mt-0.5 truncate text-[11px] text-ink-soft">{n.summary}</p>}
                    </div>
                    <span className="shrink-0 rounded-full bg-ink-soft/10 px-2 py-0.5 text-[10.5px] font-semibold text-ink-soft">
                      {n.status === "played" ? "已展开" : n.status === "failed" ? "超时失败" : "已过期"}
                    </span>
                  </div>
                ))}
              </section>
            )}
            <div className="quest-album-grid">
              {sides.slice(sidePage * 4, sidePage * 4 + 4).map(({ line, state }) => {
                const portrait = game.npcs.find((npc) => (line.name + (line.desc ?? "")).includes(npc.name) && npc.avatar)?.avatar;
                return (
                  <article key={line.id} className="quest-album-card">
                    <div className="quest-album-art">
                      {portrait ? <img src={portrait} alt="" loading="lazy" /> : <IconStar size={32} />}
                      <h3>{line.name || "支线剧情"}</h3>
                    </div>
                    <div className="quest-album-card-body">
                      {!!line.trigger?.length && (
                        <div className="quest-album-condition">
                          <span>开启条件</span>
                          <p>{line.trigger.map((condition) => condBrief(condition, game.fixedEvents ?? [])).join(" · ")}</p>
                        </div>
                      )}
                      <p className="quest-album-description">{line.desc || (state === "pending" ? "尚待揭晓" : "这段故事已写入剧情志。")}</p>
                      <span className={`quest-album-state ${SIDE_TONE[state]}`}>{SIDE_STATE_LABEL[state]}</span>
                    </div>
                  </article>
                );
              })}
            </div>
            {sides.length > 4 && (
              <div className="quest-album-pagination">
                <button type="button" className="ui-btn" disabled={sidePage === 0} onClick={() => setSidePage((page) => Math.max(0, page - 1))}>上一页</button>
                <span>{Math.min(sidePage + 1, Math.ceil(sides.length / 4))} / {Math.ceil(sides.length / 4)}</span>
                <button type="button" className="ui-btn" disabled={(sidePage + 1) * 4 >= sides.length} onClick={() => setSidePage((page) => page + 1)}>下一页</button>
              </div>
            )}
            {triggered.length === 0 && sides.length === 0 && openNotices.length === 0 && pastNotices.length === 0 && (
              <div className="rounded-2xl border border-dashed border-line/80 bg-paper-2/40 px-4 py-8 text-center">
                <p className="text-[13px] font-semibold text-ink">暂无支线</p>
                <p className="mt-1 text-[12px] leading-relaxed text-ink-soft">满足条件或聊到相关话题时会自动展开</p>
              </div>
            )}
            {triggered.map((x) => {
              const entry = journal.find((e) => e.kind === "quest" && e.title.includes(x.title));
              return (
                <button
                  key={x.id}
                  type="button"
                  onClick={() => { if (entry) { onNavigate?.(); openReplay(entry.id); } }}
                  className="flex w-full items-center gap-3 rounded-2xl border border-line/70 bg-paper px-3.5 py-3 text-left transition hover:border-jade/50"
                >
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-jade/12 text-jade-deep" aria-hidden>
                    <IconStar size={16} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <b className="block truncate text-[14px] text-ink">{x.title}</b>
                    <p className="mt-0.5 truncate text-[11.5px] text-ink-soft">{entry ? "点开回看这段剧情" : x.condition}</p>
                  </div>
                  <Status k="done" />
                </button>
              );
            })}
            {hiddenCount > 0 && <p className="pt-0.5 text-center text-[11px] text-ink-soft/70">还有 {hiddenCount} 段支线等待触发</p>}
          </div>
        )}
        {view === "journal" && (
          <div className="space-y-2">
            {journal.length === 0 ? (
              <p className="rounded-2xl border border-dashed border-line/80 bg-paper-2/40 px-4 py-8 text-center text-[12.5px] leading-relaxed text-ink-soft">暂无留存剧情</p>
            ) : journal.map((e) => (
              <button key={e.id} type="button" onClick={() => { onNavigate?.(); openReplay(e.id); }} className="flex w-full items-center gap-3 rounded-2xl border border-line/70 bg-paper px-3.5 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[14px] text-ink">{e.title}</b>
                  <span className="mt-0.5 block truncate text-[11.5px] text-ink-soft">{[e.when, e.location].filter(Boolean).join(" · ")}</span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
