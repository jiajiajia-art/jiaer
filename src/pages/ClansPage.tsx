import { LegacyPage } from '../legacy/LegacyPage';
import { legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/clans.js?raw';

/** 世家 · 诸姓人物与交游 */
export default function ClansPage() {
  return (
    <LegacyPage page="clans" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex flex-col gap-3 px-4 pt-3 pb-4" id="clanMain">
        {/* 世家切换 */}
        <div className="shrink-0 h-[46px] flex items-center gap-3">
          <div className="shrink-0 h-[42px] pl-2 pr-5 flex items-center gap-2 rounded-r-full bg-gradient-to-r from-zhu to-zhu-light text-paper-light shadow-[0_3px_8px_rgba(168,50,42,0.3)]">
            <iconify-icon className="text-[22px]" icon="mdi:bank-outline" />
            {' '}
            <b className="font-kai text-[26px] tracking-[0.3em]">世家</b>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="clanTabs" />
        </div>
        <div className="flex-1 min-h-0 flex gap-4">
          {/* 身份筛选 */}
          <aside className="w-[124px] shrink-0 flex flex-col gap-3 pt-1" id="clanSide" />
          {/* 名录 */}
          <section className="flex-1 min-w-0 min-h-0 flex flex-col rounded-[4px] bg-paper-light/85 border border-ink/15 shadow-[0_6px_16px_rgba(31,27,22,0.12)]">
            <div className="shrink-0 min-h-[48px] px-4 py-2 flex items-center gap-3 border-b border-dashed border-ink/20" id="clanInfo" />
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="clanBody" />
            <div className="shrink-0 h-[52px] px-4 flex items-center gap-3 border-t border-ink/15" id="clanFoot" />
          </section>
        </div>
        {/* 人物卷轴详情 */}
        <div className="hidden absolute inset-0 z-30 bg-ink/45 items-center justify-center px-6 py-3" id="pMask" onClick={legacy("if (event.target === this) closeP()")}><div className="w-[1180px] h-full" id="pBox" /></div>
      </main>
    </LegacyPage>
  );
}
