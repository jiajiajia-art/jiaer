import { Panel } from '../components/Panel';
import { LegacyPage } from '../legacy/LegacyPage';
import { legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/roster.js?raw';

/** 位份册 · 人物与心结 */
export default function RosterPage() {
  return (
    <LegacyPage page="roster" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4">
        {/* 名录 */}
        <Panel as="aside" className="w-[270px] shrink-0 flex flex-col min-h-0">
          <div className="p-2 flex gap-1 border-b border-dashed border-ink/20">
            <button className="flex-1 py-1.5 text-[13px] rounded-[3px]" id="tab-ren" onClick={legacy("setTab('ren')")}>人物</button>
            <button className="flex-1 py-1.5 text-[13px] rounded-[3px]" id="tab-jie" onClick={legacy("setTab('jie')")}>位份阶序</button>
            <button className="flex-1 py-1.5 text-[13px] rounded-[3px]" id="tab-li" onClick={legacy("setTab('li')")}>礼制注</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-2 space-y-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="nameList" />
        </Panel>
        {/* 详情 */}
        <Panel as="section" className="flex-1 min-w-0 min-h-0 overflow-y-auto overflow-x-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="detail" />
      </main>
    </LegacyPage>
  );
}
