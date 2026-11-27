import { useState } from "react";
import { divorceBlocked, hasPartner, weddingBlocked, weddingCost, weddingMinAffinity } from "../game/logic";
import { wallet } from "../game/wallet";
import { divorceMode, maxSpouses } from "../game/worldRules";
import { weddingTerm } from "../lib/commSkin";
import { IconCheck, IconHeart } from "../lib/icons";
import { useGame } from "../store/gameCtx";

/* 婚礼入口：已交往 → 举办婚礼；已婚 → 夫妻标记 */
export default function Wedding({ pid, name, onWedding }: { pid: string; name: string; onWedding?: () => void }) {
  const { game, busy, simWedding, simDivorce } = useGame();
  const [ask, setAsk] = useState(false);
  if (!game) return null;
  const s = game.sim;
  if (s.spouses?.includes(pid)) {
    const no = divorceBlocked(s, pid);
    const forbid = divorceMode() === "forbid";
    return (
      <div className="space-y-2">
        <p className="rounded-xl border border-coral/40 bg-coral/10 py-2.5 text-center text-[13.5px] font-bold text-coral">你与{name}已结为夫妻</p>
        {!forbid && (ask ? (
          <div className="flex gap-2">
            <button onClick={() => { setAsk(false); simDivorce(pid); }} disabled={busy || !!no} className="flex-1 rounded-xl border border-danger/50 py-2 text-[12.5px] font-bold text-danger disabled:opacity-50">确认离婚</button>
            <button onClick={() => setAsk(false)} className="flex-1 rounded-xl border border-line py-2 text-[12.5px] text-ink-soft">再想想</button>
          </div>
        ) : (
          <button onClick={() => setAsk(true)} disabled={busy || !!no} className="w-full text-center text-[11.5px] text-ink-soft transition hover:text-danger disabled:cursor-not-allowed disabled:hover:text-ink-soft">
            {no || (divorceMode() === "unilateral" ? "提出离婚（单方可离 · 伤感情）" : "协议离婚（对方已同意）")}
          </button>
        ))}
      </div>
    );
  }
  const partnered = hasPartner(s, pid);
  const cost = weddingCost(), minAff = weddingMinAffinity();
  const funds = wallet.balance(game);
  const fmt = (n: number) => wallet.fmt(n, game, (x) => `¥${Math.max(0, x).toLocaleString("zh-CN")}`);
  const why = weddingBlocked(s, pid, s.rel?.[pid] ?? 0, funds, fmt);
  const max = maxSpouses();
  const aff = s.rel?.[pid] ?? 0;
  const checks: [string, boolean][] = max
    ? [
        ["已确认恋爱关系", partnered],
        [`好感 ≥ ${minAff}（当前 ${aff}）`, aff >= minAff],
        [max === 1 ? "你目前没有配偶" : `配偶未满 ${max} 位（已有 ${s.spouses?.length ?? 0}）`, (s.spouses?.length ?? 0) < max],
        [`婚礼费用 ${fmt(cost)}（现有 ${fmt(funds)}）`, funds >= cost],
      ]
    : [];
  // 其余拦截（如婚姻上限）不在清单里，单独提示；同性不再硬拦，世俗偏见只影响被发现后的闲话
  const extra = why && checks.every(([, ok]) => ok) ? why : "";
  return (
    <div className="rounded-2xl border border-coral/25 bg-gradient-to-br from-coral/[0.07] to-gold/[0.05] p-3.5">
      <div className="mb-2.5 flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-coral/15 text-coral"><IconHeart width={15} height={15} aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-bold text-ink">{partnered ? `你与${name}正在交往` : `与${name}${weddingTerm()}`}</span>
          <span className="block text-[11px] text-ink-soft">{max ? "条件齐了，就可以谈婚论嫁" : "这个世界没有婚姻制度，你们以伴侣相守"}</span>
        </span>
      </div>
      {checks.length > 0 && (
        <ul className="mb-3 space-y-1">
          {checks.map(([t, ok]) => (
            <li key={t} className={`flex items-center gap-2 text-[12px] ${ok ? "text-ink" : "text-ink-soft"}`}>
              <span className={`grid h-4 w-4 shrink-0 place-items-center rounded-full ${ok ? "bg-jade text-white" : "border border-line"}`}>{ok && <IconCheck width={10} height={10} aria-hidden />}</span>
              {t}
            </li>
          ))}
        </ul>
      )}
      {extra && <p className="mb-2 text-[11.5px] text-danger">{extra}</p>}
      {max > 0 && (
        <button type="button" onClick={() => { simWedding(pid); onWedding?.(); }} disabled={busy || !!why}
          className="w-full rounded-xl bg-gradient-to-r from-[var(--coral)] to-[var(--gold)] py-2.5 text-[13.5px] font-bold text-white shadow-md transition active:scale-[0.99] disabled:cursor-not-allowed disabled:from-transparent disabled:to-transparent disabled:bg-paper disabled:text-ink-soft disabled:shadow-none disabled:ring-1 disabled:ring-line">
          {why ? "条件未满足" : `举办婚礼 · ${fmt(cost)}`}
        </button>
      )}
    </div>
  );
}
