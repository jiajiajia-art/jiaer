/**
 * 功能注释：玩家菜单「世界书」只读面板。
 * 仅展示作者勾选「在游戏内展示」的条目标题与正文；隐藏条目不出现在列表。
 */
import { useMemo, useState } from "react";
import { useGame } from "../store/gameCtx";
import { defaultWorldBook } from "../game/worldbook";
import { listPlayerVisibleWorldBook } from "../lib/worldBookDeps";
import { asTrimmedString } from "../lib/asTrimmedString";

export default function PlayerWorldBookPanel() {
  const { game } = useGame();
  const [openId, setOpenId] = useState<string | null>(null);
  const entries = useMemo(
    () => listPlayerVisibleWorldBook(game?.worldBook ?? defaultWorldBook()),
    [game?.worldBook],
  );

  if (!game) return null;

  if (!entries.length) {
    return (
      <div className="rounded-2xl border border-dashed border-line bg-paper/30 px-4 py-10 text-center">
        <p className="text-[13px] font-bold text-ink">暂无公开的世界书</p>
        <p className="mt-1.5 text-[12px] leading-relaxed text-ink-soft">
          作者尚未开放可在游戏内查看的设定条目。
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <p className="text-[12px] leading-relaxed text-ink-soft">
        作者公开的世界设定。点开可阅读正文；未公开的条目不会出现在此。
      </p>
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/40 px-3.5 py-2">
        <span className="text-[11px] font-bold tracking-[0.22em] text-ink-soft">LOREBOOK</span>
        <span className="h-3 w-px bg-line" />
        <span className="text-[12px] text-ink-soft">
          公开 <span className="font-bold text-jade-deep">{entries.length}</span> 条
        </span>
      </div>
      <div className="space-y-2">
        {entries.map((e) => {
          const title = asTrimmedString(e.title) || "未命名条目";
          const body = asTrimmedString(e.content);
          const isOpen = openId === e.id;
          return (
            <div key={e.id} className="rounded-2xl border border-line bg-paper/50 overflow-hidden">
              <button
                type="button"
                className="flex w-full items-center gap-2 px-3.5 py-3 text-left transition hover:bg-paper-2/50"
                onClick={() => setOpenId(isOpen ? null : e.id)}
                aria-expanded={isOpen}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-bold text-ink">{title}</span>
                  {!isOpen && body ? (
                    <span className="mt-0.5 block truncate text-[11.5px] text-ink-soft">{body}</span>
                  ) : null}
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-ink-soft">{isOpen ? "收起" : "阅读"}</span>
              </button>
              {isOpen && (
                <div className="border-t border-line px-3.5 py-3">
                  {body ? (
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
    </div>
  );
}
