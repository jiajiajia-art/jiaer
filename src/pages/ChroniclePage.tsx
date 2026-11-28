import { Panel } from '../components/Panel';
import { LegacyPage } from '../legacy/LegacyPage';
import { legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/chronicle.js?raw';

/** 纪事 · 生平与子孙谱 */
export default function ChroniclePage() {
  return (
    <LegacyPage page="chronicle" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_80%_10%,rgba(120,95,60,0.16),transparent_40%),radial-gradient(circle_at_8%_92%,rgba(60,50,40,0.14),transparent_45%)]" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4">
        {/* 主母一生 */}
        <aside className="w-[300px] shrink-0 flex flex-col gap-3 min-h-0">
          <div className="relative overflow-hidden rounded-[4px] bg-ink text-paper-light p-4" id="lifeCard" />
          <Panel className="flex-1 min-h-0 flex flex-col">
            <p className="px-4 pt-3 pb-1 text-[12px] tracking-widest text-ink-400 flex items-center gap-1">
              <iconify-icon icon="mdi:timeline-text-outline" />
              一世年轮
            </p>
            <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-4 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="ageLine" />
          </Panel>
        </aside>
        {/* 主区 */}
        <Panel as="section" className="flex-1 min-w-0 flex flex-col min-h-0">
          <div className="shrink-0 p-2 flex items-center gap-1 border-b border-dashed border-ink/20">
            <button className="px-4 py-1.5 text-[14px] rounded-[3px]" id="tab-ask" onClick={legacy("setTab('ask')")}>待决家事</button>
            <button className="px-4 py-1.5 text-[14px] rounded-[3px]" id="tab-tree" onClick={legacy("setTab('tree')")}>子孙谱</button>
            <button className="px-4 py-1.5 text-[14px] rounded-[3px]" id="tab-ren" onClick={legacy("setTab('ren')")}>人情世家</button>
            <button className="px-4 py-1.5 text-[14px] rounded-[3px]" id="tab-ji" onClick={legacy("setTab('ji')")}>家族纪事</button>
            <p className="ml-auto pr-2 text-[12px] text-ink-400">旁人之心、生男生女由天；如何养、如何断、与谁亲疏由你</p>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="panel" />
        </Panel>
      </main>
      {/* 结果 */}
      <div className="hidden absolute inset-0 z-40 bg-ink/60 items-center justify-center" id="toast">
        <div className="w-[520px] rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-6 py-3 bg-ink text-paper-light flex items-center gap-2">
            <iconify-icon className="text-[20px] text-jin" icon="mdi:feather" />
            <p className="font-kai text-[20px]" id="toastHead">家事已断</p>
          </div>
          <p className="px-6 py-5 font-kai text-[17px] leading-[1.9]" id="toastText" />
          <div className="px-6 pb-4 flex justify-end gap-2">
            <button className="px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]" onClick={legacy("closeToast()")}>知道了</button>
          </div>
        </div>
      </div>
    </LegacyPage>
  );
}
