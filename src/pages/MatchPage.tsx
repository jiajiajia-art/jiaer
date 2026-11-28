import { Panel } from '../components/Panel';
import { LegacyPage } from '../legacy/LegacyPage';
import { legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/match.js?raw';

/** 婚配 · 议婚、遣媒、六礼 */
export default function MatchPage() {
  return (
    <LegacyPage page="match" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4">
        {/* 待字名录 */}
        <Panel as="aside" className="w-[270px] shrink-0 flex flex-col min-h-0">
          <div className="px-3 py-2.5 flex items-center gap-2 border-b border-dashed border-ink/20">
            <span className="w-1.5 h-5 bg-zhu" />
            {' '}
            <b className="font-kai text-[18px]">适婚子嗣</b>
            {' '}
            <span className="ml-auto text-[12px] text-ink-400" id="matchCnt" />
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="matchNav" />
        </Panel>
        {/* 议婚 */}
        <Panel as="section" className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="matchDetail" />
      </main>
      {/* 六礼 / 结果弹层 */}
      <div className="hidden absolute inset-0 z-40 bg-ink/50 items-center justify-center p-8" id="riteMask" onClick={legacy("if (event.target === this) closeRite()")}>
        <div className="w-[760px] max-h-[620px] overflow-y-auto overflow-x-hidden rounded-[4px] bg-paper-light border border-ink/20 shadow-[0_20px_50px_rgba(0,0,0,0.4)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="riteBox" />
      </div>
    </LegacyPage>
  );
}
