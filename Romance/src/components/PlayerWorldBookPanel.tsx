/**
 * 功能注释：玩家菜单「世界书」。
 * 展示作者常驻设定、玩家自建与剧情记忆；可在此新增 / 编辑 / 删除，写入当前存档。
 */
import { useMemo, useState } from "react";
import { useGame } from "../store/gameCtx";
import { defaultWorldBook } from "../game/worldbook";
import type { WorldBookEntry } from "../lib/types";
import { blankPlayerWorldBookEntry, listPlayerVisibleWorldBook } from "../lib/worldBookDeps";
import { asTrimmedString } from "../lib/asTrimmedString";
import { useConfirm } from "./EditorKit";

function splitKeywords(raw: string): string[] {
  return raw.split(/[,，、\s]+/).map((k) => k.trim()).filter(Boolean);
}

export default function PlayerWorldBookPanel() {
  const { game, setWorldBook } = useGame();
  const [confirm, confirmEl] = useConfirm();
  const [openId, setOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);

  const book = game?.worldBook ?? defaultWorldBook();
  const entries = useMemo(
    () => listPlayerVisibleWorldBook(game?.worldBook ?? defaultWorldBook()),
    [game?.worldBook],
  );

  if (!game) return null;

  // 功能注释：玩家侧不提供「是否注入」开关；自建条目恒注入，作者条目保留创作者的 enabled（创作者用 showInGame 控可见性）
  const update = (id: string, patch: Partial<WorldBookEntry>) => {
    setWorldBook(book.map((e) => {
      if (e.id !== id) return e;
      const next = { ...e, ...patch };
      if (e._player || e._mem) next.enabled = true;
      return next;
    }));
  };

  const remove = async (id: string) => {
    const t = asTrimmedString(book.find((e) => e.id === id)?.title) || "未命名条目";
    if (!(await confirm(`确定删除世界书条目「${t}」？`))) return;
    setWorldBook(book.filter((e) => e.id !== id));
    if (openId === id) setOpenId(null);
    if (editingId === id) setEditingId(null);
  };

  const add = () => {
    const maxOrder = book.reduce((m, e) => Math.max(m, e.order ?? 100), 0);
    const fresh = blankPlayerWorldBookEntry(maxOrder + 10);
    setWorldBook([...book, fresh]);
    setOpenId(fresh.id);
    setEditingId(fresh.id);
  };

  return (
    <div className="space-y-2.5">
      {confirmEl}
      <p className="text-[12px] leading-relaxed text-ink-soft">
        可阅读作者公开的世界设定，也可记下自己的规则。自建与修改写入当前存档，命中关键词时会自动注入剧情提示。
      </p>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/40 px-3.5 py-2">
        <span className="text-[11px] font-bold tracking-[0.22em] text-ink-soft">LOREBOOK</span>
        <span className="h-3 w-px bg-line" />
        <span className="text-[12px] text-ink-soft">
          共 <span className="font-bold text-jade-deep">{entries.length}</span> 条
        </span>
      </div>

      {!entries.length ? (
        <div className="rounded-2xl border border-dashed border-line bg-paper/30 px-4 py-10 text-center">
          <p className="text-[13px] font-bold text-ink">暂无世界书条目</p>
          <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
            暂时没有设定条目时，也可以自己新增一条笔记。
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => {
            const title = asTrimmedString(e.title) || "未命名条目";
            const body = asTrimmedString(e.content);
            const isOpen = openId === e.id;
            const isEditing = editingId === e.id;
            return (
              <div key={e.id} className="rounded-2xl border border-line bg-paper/50 overflow-hidden">
                <div className="flex items-stretch gap-0">
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-2 px-3.5 py-3 text-left transition hover:bg-paper-2/50"
                    onClick={() => {
                      if (isEditing) return;
                      setOpenId(isOpen ? null : e.id);
                    }}
                    aria-expanded={isOpen}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-1.5">
                        <span className="block truncate text-[14px] font-bold text-ink">{title}</span>
                        {e._mem && (
                          <span className="shrink-0 rounded-full bg-coral/12 px-1.5 py-0.5 text-[10px] font-bold text-coral">剧情记忆</span>
                        )}
                        {e._player && (
                          <span className="shrink-0 rounded-full bg-jade/12 px-1.5 py-0.5 text-[10px] font-bold text-jade-deep">我的</span>
                        )}
                      </span>
                      {!isOpen && !isEditing && body ? (
                        <span className="mt-0.5 block truncate text-[11.5px] text-ink-soft">{body}</span>
                      ) : null}
                    </span>
                    {!isEditing && (
                      <span className="shrink-0 text-[11px] font-semibold text-ink-soft">{isOpen ? "收起" : "阅读"}</span>
                    )}
                  </button>
                  <div className="flex shrink-0 items-center gap-1 border-l border-line px-2">
                    <button
                      type="button"
                      className="rounded-lg px-2 py-1 text-[11.5px] font-bold text-ink transition hover:bg-paper-2 hover:text-jade-deep"
                      onClick={() => {
                        setEditingId(isEditing ? null : e.id);
                        setOpenId(e.id);
                      }}
                    >
                      {isEditing ? "完成" : "编辑"}
                    </button>
                    <button
                      type="button"
                      className="rounded-lg px-2 py-1 text-[11.5px] font-bold text-ink transition hover:bg-danger/10 hover:text-danger"
                      onClick={() => void remove(e.id)}
                      aria-label="删除该条"
                    >
                      删除
                    </button>
                  </div>
                </div>

                {(isOpen || isEditing) && (
                  <div className="border-t border-line px-3.5 py-3 space-y-2.5">
                    {isEditing ? (
                      <>
                        <label className="block">
                          <span className="mb-1 block text-[10.5px] font-bold tracking-[0.16em] text-ink-soft">条目标题</span>
                          <input
                            value={e.title}
                            onChange={(ev) => update(e.id, { title: ev.target.value })}
                            placeholder="如：校规 / 我的人设补充"
                            className="w-full rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[13.5px] font-bold text-ink placeholder:font-normal placeholder:text-ink-soft/70 focus:border-jade focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[10.5px] font-bold tracking-[0.16em] text-ink-soft">触发关键词 · 逗号分隔（剧情出现这些词才注入）</span>
                          <input
                            value={(e.keywords ?? []).join("，")}
                            onChange={(ev) => update(e.id, { keywords: splitKeywords(ev.target.value) })}
                            placeholder="如：宿舍，晚自习"
                            className="w-full rounded-lg border border-line bg-paper-2 px-2.5 py-1.5 text-[12.5px] text-ink placeholder:text-ink-soft/70 focus:border-jade focus:outline-none"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block text-[10.5px] font-bold tracking-[0.16em] text-ink-soft">设定正文</span>
                          <textarea
                            value={e.content}
                            onChange={(ev) => update(e.id, { content: ev.target.value })}
                            placeholder="写下这段世界设定、人物背景或你想让剧情记住的事……"
                            rows={4}
                            className="w-full resize-y rounded-lg border border-line bg-paper-2 px-2.5 py-2 text-[13px] leading-relaxed text-ink placeholder:text-ink-soft/70 focus:border-jade focus:outline-none"
                          />
                        </label>
                      </>
                    ) : body ? (
                      <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-ink">{body}</p>
                    ) : (
                      <p className="text-[12px] text-ink-soft">（本条暂无正文）</p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={add}
        className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-jade/50 bg-jade/5 py-3 text-[13.5px] font-bold text-jade-deep transition hover:bg-jade/10"
      >
        <span className="text-[16px] leading-none">＋</span>新增一条世界书条目
      </button>
    </div>
  );
}
