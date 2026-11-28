import { LegacyPage } from '../legacy/LegacyPage';
import controller from '../legacy/controllers/clan.js?raw';

/** 世家谱牒 · 一姓详情与姻亲 */
export default function ClanPage() {
  return (
    <LegacyPage page="clan" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex flex-col gap-3 px-4 pt-3 pb-4">
        {/* 世家切换 */}
        <div className="shrink-0 h-[46px] flex items-center gap-3">
          <div className="shrink-0 h-[42px] pl-2 pr-5 flex items-center gap-2 rounded-r-full bg-gradient-to-r from-zhu to-zhu-light text-paper-light shadow-[0_3px_8px_rgba(168,50,42,0.3)]">
            <iconify-icon className="text-[22px]" icon="mdi:family-tree" />
            {' '}
            <b className="font-kai text-[24px] tracking-[0.2em]">世家谱牒</b>
          </div>
          <div className="flex-1 min-w-0 flex items-center gap-1.5 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="clanTabs" />
          <a className="shrink-0 h-[38px] px-3 flex items-center gap-1 rounded-[3px] border border-ink/30 text-[13px] hover:bg-ink/5" href="#/clans">
            <iconify-icon className="text-zhu" icon="mdi:bank-outline" />
            世家总览
          </a>
        </div>
        <div className="flex-1 min-h-0 grid grid-cols-[318px_minmax(0,1fr)_356px] gap-3">
          {/* 门第 · 简介 · 史事 */}
          <section className="min-h-0 flex flex-col rounded-[4px] bg-paper-light/85 border border-ink/15 shadow-[0_6px_16px_rgba(31,27,22,0.12)] overflow-hidden">
            <div className="shrink-0" id="pHead" />
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pIntro" />
          </section>
          {/* 家主要人 · 世系谱 */}
          <section className="min-h-0 flex flex-col rounded-[4px] bg-paper-light/85 border border-ink/15 shadow-[0_6px_16px_rgba(31,27,22,0.12)] overflow-hidden">
            <div className="shrink-0 h-[40px] px-4 flex items-center gap-2 border-b border-dashed border-ink/20">
              <iconify-icon className="text-zhu text-[18px]" icon="mdi:account-tie" />
              <b className="font-kai text-[18px]">家主与族中要人 · 世系</b>
              {' '}
              <span className="ml-auto text-[11px] text-ink-400">点人名展开卷轴详情</span>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pTree" />
          </section>
          {/* 与本家往来 · 近年家事 */}
          <section className="min-h-0 flex flex-col rounded-[4px] bg-paper-light/85 border border-ink/15 shadow-[0_6px_16px_rgba(31,27,22,0.12)] overflow-hidden">
            <div className="shrink-0 h-[40px] px-4 flex items-center gap-2 border-b border-dashed border-ink/20">
              <iconify-icon className="text-zhu text-[18px]" icon="mdi:handshake-outline" />
              <b className="font-kai text-[18px]">两家往来</b>
              {' '}
              <span className="ml-auto text-[12px]" id="relTag" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pRel" />
          </section>
        </div>
      </main>
    </LegacyPage>
  );
}
