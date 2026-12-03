import { wallet } from "../game/wallet";
import { useState, type ReactNode } from "react";
import { useGame } from "../store/gameCtx";
import { isConfigured } from "../lib/ai";
import type { Diary, WeekReport } from "../store/gameCtx";
import { IconHeart, IconPin, IconScroll, IconSpark, IconStar, IconUser, IconUsers } from "../lib/icons";

/* 周结算报告卡：数值与收支合并 → 纪事 → 日记入口 → 开启下周。全部主题变量驱动。 */

const GRADE_TONE: Record<string, string> = { 完美: "gold", 大成功: "coral", 成功: "jade", 失败: "ink-soft", 糟糕: "danger" };
// 数值上升反而是坏事的项
const BAD_UP = /压力|黑粉|负债|疲劳/;
/** 功能注释：无实质变化时的空态结算文案，界面不单独展示 */
const SETTLE_FLUFF = /平稳的一周|继续打磨自己/;
/** 功能注释：纪事标签用线性图标，禁止装饰字符 */
const TAG_ICON: Record<string, ReactNode> = {
  居家: <IconUser size={12} />,
  购物: <IconStar size={12} />,
  交涉: <IconScroll size={12} />,
  踩点: <IconPin size={12} />,
  剧情: <IconSpark size={12} />,
  情感: <IconHeart size={12} />,
  定情: <IconHeart size={12} />,
  人脉: <IconUsers size={12} />,
  纪事: <IconScroll size={12} />,
};

function parseChange(c: string) {
  const m = c.match(/^(.+?)\s*([+-])\s*([\d.,]+)(.*)$/);
  if (!m) return { label: c, sign: 0, val: "" };
  return { label: m[1].trim(), sign: m[2] === "+" ? 1 : -1, val: `${m[2]}${m[3]}${m[4]}`.trim() };
}

/* 文本里的「+3 / -5」高亮成小徽标 */
function Rich({ text }: { text: string }) {
  const parts = text.split(/([^\s，。、；·（）()]+?\s?[+-]\d+(?:\.\d+)?万?)/g);
  return (
    <>
      {parts.map((p, i) => {
        const m = p.match(/^(.+?)\s?([+-])(\d+(?:\.\d+)?万?)$/);
        if (!m) return <span key={i}>{p}</span>;
        const good = (m[2] === "+") !== BAD_UP.test(m[1]);
        return (
          <b key={i} className="mx-0.5 inline-block rounded-[4px] px-1 text-[11px] font-bold" style={{ color: `var(--${good ? "jade" : "danger"})`, background: `color-mix(in srgb, var(--${good ? "jade" : "danger"}) 12%, transparent)` }}>
            {m[1]} {m[2]}{m[3]}
          </b>
        );
      })}
    </>
  );
}

type Bill = { lines: { label: string; amount: number }[]; total: number; monthEnd?: boolean } | null | undefined;
// 功能注释：金额跟随作品货币（wallet），不写死人民币符号
const yuan = (v: number) => `${v < 0 ? "−" : ""}${wallet.fmt(Math.abs(Math.round(v)))}`;
const head = "mb-1.5 text-[10.5px] font-bold tracking-[0.25em] text-ink-soft";

/* 周结算报告：预警 → 数值+收支（合并） → 纪事 → 实质结算备注 → 日记 → 开启下周 */
export default function WeekReportCard({ report: r, changes, diary, bill, earned, onNext, onOpenDiary }: { report: WeekReport; changes: string[]; diary?: Diary; bill?: Bill; earned?: number; onNext?: () => void; onOpenDiary?: () => void }) {
  const [allEvents, setAllEvents] = useState(false);
  const { cfg, game } = useGame();
  // 功能注释：周属性总结纯代码驱动；周记由后台 AI 写进日记本，这里只显示状态与入口
  const entry = (game?.weekDiaries ?? []).find((e) => e.week === r.week);
  const tone = (r.grade && GRADE_TONE[r.grade]) || "jade";
  const cs = changes.map(parseChange);
  const rows = diary?.rows ?? [];
  const isMoney = (label: string) => label === wallet.name() || label === "资金";
  const fmt = (label: string, v: number) => (isMoney(label) ? yuan(v) : String(v));
  const upGood = (label: string, from: number, to: number) => (BAD_UP.test(label) ? to < from : to > from);
  const shown = allEvents ? r.events : r.events.slice(0, 3);
  const showBill = !r.span && !!bill;
  const settleNotes = r.settle.filter((x) => !SETTLE_FLUFF.test(x));
  const hasValues = rows.length > 0 || cs.length > 0;
  const net = (earned ?? 0) - (bill?.total ?? 0);
  const weekLine = r.span
    ? `第 ${r.week}～${r.weekTo ?? r.week} 周`
    : `第 ${r.week} 周`;
  const whenLine = [weekLine, diary ? `${diary.date} · ${diary.season}` : "", r.grade || ""].filter(Boolean).join(" · ");

  return (
    <div className="space-y-3">
      {/* 功能注释：仅保留一行周次/日期，不再用「收获颇丰」总评大卡 */}
      {whenLine && (
        <p className="text-[12px] leading-snug text-ink-soft">
          {weekLine}
          {diary ? <span> · {diary.date} · {diary.season}</span> : null}
          {r.grade ? <span className="ml-1.5 font-bold" style={{ color: `var(--${tone})` }}>{r.grade}</span> : null}
        </p>
      )}

      {/* 预警：一行标题 + 一行建议 */}
      {r.warnings.map((w, i) => {
        const [title, ...rest] = w.replace(/^\s*/, "").split(/——/);
        return (
          <div key={i} className="flex gap-2.5 rounded-[10px] px-3 py-2.5" style={{ background: "color-mix(in srgb, var(--danger) 8%, transparent)" }}>
            <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-black text-white" style={{ background: "var(--danger)" }}>!</span>
            <div className="min-w-0 text-[12.5px] leading-relaxed">
              <p className="font-bold" style={{ color: "var(--danger)" }}>{title}</p>
              {rest.length > 0 && <p className="text-ink-soft">{rest.join("——")}</p>}
            </div>
          </div>
        );
      })}

      {/* 功能注释：数值变化与本周收支合并为一块，避免两段重复标题 */}
      {(hasValues || showBill) && (
        <section>
          <p className={head}>{r.span ? "期间变化" : "本周变化"}{showBill && bill!.monthEnd ? " · 含周期账单" : ""}</p>
          <div className="ui-card divide-y divide-dashed divide-line px-3 py-0.5">
            {rows.length > 0
              ? rows.map((x) => {
                  const g = upGood(x.label, x.from, x.to);
                  const d = x.to - x.from;
                  return (
                    <div key={x.label} className="flex items-center gap-2 py-1.5 text-[12.5px]">
                      <span className="w-10 shrink-0 font-bold text-ink">{x.label}</span>
                      <span className="min-w-0 flex-1 truncate tabular-nums text-ink-soft">{fmt(x.label, x.from)} → <b className="text-ink">{fmt(x.label, x.to)}</b></span>
                      <span className="shrink-0 font-mono text-[12px] font-bold" style={{ color: `var(--${g ? "jade" : "danger"})` }}>{d > 0 ? "+" : "−"}{isMoney(x.label) ? yuan(Math.abs(d)) : Math.abs(d)}</span>
                    </div>
                  );
                })
              : cs.map((c, i) => {
                  const g = c.sign === 0 ? null : (c.sign > 0) !== BAD_UP.test(c.label);
                  return (
                    <div key={i} className="flex items-center gap-2 py-1.5 text-[12.5px]">
                      <span className="min-w-0 flex-1 truncate font-bold text-ink">{c.label}</span>
                      <span className="shrink-0 font-mono text-[12px] font-bold" style={{ color: `var(--${g === null ? "ink-soft" : g ? "jade" : "danger"})` }}>{c.val || "—"}</span>
                    </div>
                  );
                })}
            {showBill && (
              <>
                {!!earned && (
                  <div className="flex justify-between py-1.5 text-[12.5px]">
                    <span className="text-ink-soft">本周进账</span>
                    <span className="font-mono font-semibold text-jade">+{yuan(earned)}</span>
                  </div>
                )}
                {bill!.lines.map((l, i) => (
                  <div key={i} className="flex justify-between py-1.5 text-[12.5px]">
                    <span className="text-ink-soft">{l.label}</span>
                    <span className="font-mono font-semibold text-ink">−{yuan(l.amount)}</span>
                  </div>
                ))}
                <div className="flex justify-between py-1.5 text-[12.5px] font-bold">
                  <span className="text-ink">结算合计</span>
                  <span className="font-mono" style={{ color: `var(--${net < 0 ? "danger" : "jade"})` }}>{net < 0 ? "" : "+"}{yuan(net)}</span>
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* 本周纪事：默认 3 条，可展开 */}
      {r.events.length > 0 && (
        <section>
          <p className={head}>{r.span ? "期间纪事" : "本周纪事"} · {r.events.length}</p>
          <ul className="space-y-1.5">
            {shown.map((e, i) => (
              <li key={i} className="flex gap-2 text-[12.5px] leading-relaxed text-ink">
                <span className="mt-[3px] grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full bg-coral/12 text-coral" title={e.tag}>{TAG_ICON[e.tag] ?? <IconScroll size={12} />}</span>
                <span className="min-w-0"><Rich text={e.text} /></span>
              </li>
            ))}
          </ul>
          {r.events.length > 3 && (
            <button type="button" onClick={() => setAllEvents((v) => !v)} className="mt-1.5 text-[11.5px] font-semibold text-jade">
              {allEvents ? "收起" : `展开其余 ${r.events.length - 3} 条`}
            </button>
          )}
        </section>
      )}

      {/* 功能注释：只展示有实质内容的结算备注，空态「平稳的一周」不占位 */}
      {settleNotes.length > 0 && (
        <section className="flex flex-wrap gap-1.5">
          {settleNotes.map((x, i) => <span key={i} className="rounded-full border border-line bg-paper-2 px-2.5 py-1 text-[11.5px] text-ink"><Rich text={x} /></span>)}
        </section>
      )}

      {/* 日记本入口：本周周记由 AI 在后台撰写 */}
      {isConfigured(cfg) ? (
        <button
          type="button"
          onClick={onOpenDiary}
          disabled={!onOpenDiary}
          className="ui-card flex w-full items-center gap-3 px-3.5 py-2.5 text-left transition hover:border-jade/50"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-gold/15 text-gold"><IconScroll size={15} /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-ink">
              {entry?.status === "done" ? `本周日记 ·「${entry.title}」` : entry?.status === "failed" ? "本周日记没写成" : "本周日记正在写…"}
            </span>
            <span className="block text-[11.5px] text-ink-soft">
              {entry?.status === "done" ? "已收进日记本，点开翻看" : entry?.status === "failed" ? "去日记本里点「重写」" : "写好会收进日记本，可以先开启下一周"}
            </span>
          </span>
          <span className="shrink-0 text-[12px] font-semibold text-jade">日记本 ›</span>
        </button>
      ) : (
        <p className="text-[11.5px] text-ink-soft">未配置 AI，不会生成周记；配置后每周结算会自动写一篇收进日记本。</p>
      )}

      {onNext && (
        <button type="button" onClick={onNext} className="w-full rounded-[10px] py-2.5 text-[14px] font-bold text-white shadow-sm transition hover:brightness-110 active:scale-[0.99]" style={{ background: "linear-gradient(90deg, var(--jade), var(--coral))" }}>
          开启第 {(r.weekTo ?? r.week) + 1} 周 →
        </button>
      )}
    </div>
  );
}
