import type { ReactNode } from "react";

/* 模组编辑器 · 剧情线：主线 / 结局同页纵向合并；支线已并入「固定事件」。
 * 有账单时结局区可配破产线等经济规则。 */
export type PlotTab = "main" | "end";
export const PLOT_TABS: { k: PlotTab; label: string }[] = [
  { k: "main", label: "主线" },
  { k: "end", label: "结局" },
];

export default function PlotLinesTabs({ counts, actions, main, end }: {
  counts: Partial<Record<PlotTab, number>>;
  /** 功能注释：标题行右侧操作（如「＋ 新增」），避免按钮再占正文首行 */
  actions?: Partial<Record<PlotTab, ReactNode>>;
  main: ReactNode;
  end: ReactNode;
}) {
  const body: Record<PlotTab, ReactNode> = { main, end };
  return (
    <div className="space-y-4" aria-label="剧情线">
      {PLOT_TABS.map((t) => (
        <section key={t.k} className="space-y-2">
          <div className="flex items-center justify-between gap-2 border-b border-line/50 pb-1">
            <div className="flex min-w-0 items-center gap-2">
              <h3 className="text-[12.5px] font-bold text-ink">{t.label}</h3>
              {counts[t.k] ? (
                <span className="rounded-full bg-jade/12 px-1.5 py-px text-[10.5px] font-bold tabular-nums text-jade">
                  {counts[t.k]}
                </span>
              ) : null}
            </div>
            {actions?.[t.k] ? <div className="shrink-0">{actions[t.k]}</div> : null}
          </div>
          <div>{body[t.k]}</div>
        </section>
      ))}
    </div>
  );
}
