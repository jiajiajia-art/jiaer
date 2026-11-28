import { Panel } from '../components/Panel';
import { LegacyPage } from '../legacy/LegacyPage';
import controller from '../legacy/controllers/kid.js?raw';

/** 子嗣 · 教养、婚宦、生平 */
export default function KidPage() {
  return (
    <LegacyPage page="kid" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4">
        {/* 子嗣名录 */}
        <Panel as="aside" className="w-[270px] shrink-0 flex flex-col min-h-0">
          <div className="px-3 py-2.5 flex items-center gap-2 border-b border-dashed border-ink/20">
            <span className="w-1.5 h-5 bg-zhu" />
            {' '}
            <b className="font-kai text-[18px]">子嗣名录</b>
            {' '}
            <span className="ml-auto text-[12px] text-ink-400" id="kidCnt" />
          </div>
          <div className="shrink-0 px-3 py-2.5 border-b border-dashed border-ink/20" id="heirBar" />
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-2 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="kidNav" />
        </Panel>
        {/* 详情 */}
        <Panel as="section" className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="kidDetail" />
      </main>
    </LegacyPage>
  );
}
