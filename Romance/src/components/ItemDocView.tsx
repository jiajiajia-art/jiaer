/* 行囊物件「查看」：有自带 HTML 则直接渲染；否则按上下文生成文书并缓存。 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useGame } from "../store/gameCtx";
import { generateItemDocHtml } from "../lib/itemDoc";
import { authoredItemHtml } from "../lib/itemHtml";
import { IconClose, IconRefresh } from "../lib/icons";

export default function ItemDocView({
  itemId,
  name,
  desc,
  html: itemHtml,
  onClose,
}: {
  itemId: string;
  name: string;
  desc?: string;
  /** 功能注释：物品自带展开 HTML（宣传单/信件等），优先于 AI 生成 */
  html?: string;
  onClose: () => void;
}) {
  const { game, commitGame } = useGame();
  const gameRef = useRef(game);
  gameRef.current = game;
  const fixedHtml = useMemo(() => authoredItemHtml({ html: itemHtml, desc }), [itemHtml, desc]);
  const [html, setHtml] = useState(() => fixedHtml || game?.itemDocs?.[itemId] || "");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const run = useCallback(async (force = false) => {
    const g = gameRef.current;
    if (!g) return;
    const authored = authoredItemHtml({ html: itemHtml, desc });
    if (authored) {
      setHtml(authored);
      setErr("");
      setBusy(false);
      return;
    }
    if (!force && g.itemDocs?.[itemId]) {
      setHtml(g.itemDocs[itemId]);
      setErr("");
      return;
    }
    setBusy(true);
    setErr("");
    try {
      const nextHtml = await generateItemDocHtml(g, { id: itemId, name, desc });
      setHtml(nextHtml);
      const latest = gameRef.current ?? g;
      commitGame({ ...latest, itemDocs: { ...(latest.itemDocs ?? {}), [itemId]: nextHtml } });
    } catch (e) {
      const msg = e instanceof Error && e.message ? e.message : "文书生成失败，请重试";
      setErr(msg);
      setHtml("");
      toast.error(msg.includes("重试") ? msg : `${msg}。请点「重试」再试一次`);
    } finally {
      setBusy(false);
    }
  }, [commitGame, desc, itemHtml, itemId, name]);

  useEffect(() => {
    setHtml(fixedHtml || gameRef.current?.itemDocs?.[itemId] || "");
    setErr("");
    void run(false);
    // 仅随物件切换自动拉取；重试走按钮
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemId, fixedHtml]);

  return (
    <div className="ui-overlay ui-overlay-heavy z-[80]" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`查看 ${name}`}
        className="ui-sheet ui-dialog ui-dialog-game animate-pop flex max-h-[92dvh] flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ui-sheet-head">
          <span className="ui-title min-w-0 flex-1 truncate">查看 · {name}</span>
          {!fixedHtml && (
            <button type="button" onClick={() => void run(true)} disabled={busy} className="ui-icon-btn" aria-label="重新生成" title="重新生成">
              <IconRefresh size={16} />
            </button>
          )}
          <button type="button" onClick={onClose} aria-label="关闭" className="ui-icon-btn"><IconClose /></button>
        </div>
        <div className="ui-dialog-body flex min-h-0 flex-1 flex-col px-3 pb-3 pt-2">
          {busy && !html && (
            <p className="py-10 text-center text-[13px] text-ink-soft">正在生成可展开的 HTML 版式…</p>
          )}
          {err && !busy && (
            <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-8 text-center">
              <p role="alert" className="text-[13.5px] leading-relaxed text-coral">{err}</p>
              <p className="text-[12px] text-ink-soft">生成失败时不会写入缓存，可点「重试」再试。</p>
              <button type="button" onClick={() => void run(true)} className="ui-btn ui-btn-soft min-w-[8rem]">
                重试
              </button>
            </div>
          )}
          {html && (
            <iframe
              title={name}
              sandbox=""
              srcDoc={html}
              className="min-h-[55dvh] w-full flex-1 rounded-xl border border-line bg-paper-2"
            />
          )}
        </div>
      </div>
    </div>
  );
}
