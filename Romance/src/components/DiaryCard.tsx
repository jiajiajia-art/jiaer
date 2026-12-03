import { wallet } from "../game/wallet";
import type { Diary } from "../store/gameCtx";

/* 推进手记：只展示日记正文与属性解析，做成一张精简的游戏状态日记 */
export default function DiaryCard({ d }: { d: Diary }) {
  const fmt = (label: string, v: number) => (label === wallet.name() || label === "资金" ? wallet.fmt(v) : String(v));
  const up = (r: Diary["rows"][number]) => (r.label === "压力" ? r.to < r.from : r.to > r.from);
  return (
    <article className="opening-note relative mb-4 overflow-hidden rounded-[6px] border border-line bg-paper py-4 pl-11 pr-4">
      <span aria-hidden className="absolute inset-y-0 left-8 w-px bg-coral/45" />
      <div aria-hidden className="absolute inset-y-4 left-2.5 flex flex-col justify-around">
        {Array.from({ length: 5 }, (_, i) => <span key={i} className="h-2.5 w-2.5 rounded-full border border-line bg-paper-2" />)}
      </div>

      <header className="flex flex-wrap items-baseline justify-between gap-x-3 border-b border-dashed border-line pb-1.5">
        <span className="font-serif text-[15px] font-bold text-ink">状态日记 · {d.date}</span>
        <span className="text-[11px] text-ink-soft">第 {d.week} 周 · {d.season}</span>
      </header>

      {d.days.length > 0 && (
        <section className="mt-2.5">
          <h4 className="text-[11px] font-bold tracking-[0.2em] text-coral">日记</h4>
          <div className="opening-note-body mt-1 !text-[13px]">
            {d.days.map((t, i) => <p key={i} className="font-serif !indent-0">{t}</p>)}
          </div>
        </section>
      )}

      <section className="mt-3">
        <h4 className="text-[11px] font-bold tracking-[0.2em] text-coral">解析</h4>
        {d.rows.length === 0 ? (
          <p className="mt-1 text-[12.5px] text-ink-soft">各项数值没有变化。</p>
        ) : (
          <ul className="mt-1 divide-y divide-dashed divide-line">
            {d.rows.map((r) => (
              <li key={r.label} className="flex items-center gap-2 py-1 text-[12.5px]">
                <span className="w-12 shrink-0 font-bold text-ink">{r.label}</span>
                <span className="shrink-0 tabular-nums text-ink-soft">{fmt(r.label, r.from)} → <b className={up(r) ? "text-jade" : "text-danger"}>{fmt(r.label, r.to)}</b></span>
                <span className="min-w-0 flex-1 truncate text-right text-[11.5px] text-ink-soft">{r.hint}</span>
              </li>
            ))}
          </ul>
        )}
        {d.sources.length > 0 && <p className="mt-1.5 text-[11.5px] leading-relaxed text-ink-soft">来源：{d.sources.join(" · ")}</p>}
      </section>
    </article>
  );
}
