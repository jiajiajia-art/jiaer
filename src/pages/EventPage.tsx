import { LegacyPage } from '../legacy/LegacyPage';
import { hideBroken, legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/event.js?raw';

/** 宅事 · 处置家事 */
export default function EventPage() {
  return (
    <LegacyPage page="event" controller={controller}>
      <main className="relative flex-1 min-h-0 overflow-hidden">
        {/* 场景底 */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#d9cba9] via-[#e6d9bb] to-[#cdbb93]" />
        <img alt="Ink wash interior of an Eastern Jin noble hall with folding screens, low lacquer tables and hanging bamboo blinds" className="absolute inset-0 w-full h-full object-cover opacity-45 mix-blend-multiply" id="sceneImg" onError={hideBroken} src="https://modao.cc/agent-py/media/generated_images/2026-11-27/ad6585ff7f1d46bf97bb1317ed29e106.jpg" />
        <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none" viewBox="0 0 1280 660">
          <defs><filter id="b8"><feGaussianBlur stdDeviation="8" /></filter></defs>
          <rect fill="#2b261f" fillOpacity="0.35" height="70" width="1280" x="0" y="0" />
          <path d="M0 70 L1280 70" stroke="#2b261f" strokeOpacity="0.5" strokeWidth="4" />
          <g stroke="#2b261f" strokeOpacity="0.2" strokeWidth="2"><path d="M120 70 L120 420 M260 70 L260 420 M1020 70 L1020 420 M1160 70 L1160 420" /></g>
          <ellipse cx="640" cy="560" fill="#2b261f" fillOpacity="0.18" filter="url(#b8)" rx="700" ry="110" />
        </svg>
        <div className="absolute top-4 left-6 z-10 flex items-center gap-3">
          <span className="px-3 py-1 bg-zhu text-paper-light font-kai text-[15px] tracking-[0.3em] rounded-[2px]" id="evSeal">宅事</span>
          <p className="font-kai text-[26px] text-paper-light drop-shadow-[0_2px_2px_rgba(0,0,0,0.5)]" id="evTitle" />
          <p className="text-[13px] text-paper-dark" id="evPlace" />
        </div>
        {/* 立绘 */}
        <div className="absolute bottom-[150px] left-[8%] z-10 transition-all duration-300" id="standL" />
        <div className="absolute bottom-[150px] right-[8%] z-10 transition-all duration-300" id="standR" />
        {/* 选项 */}
        <div className="hidden absolute z-20 left-1/2 -translate-x-1/2 top-[18%] w-[600px] flex flex-col gap-2.5" id="choiceBox" />
        {/* 对白框 */}
        <div className="absolute z-20 left-[5%] right-[5%] bottom-4 h-[150px] cursor-pointer rounded-[4px] bg-paper-light/95 border border-ink/25 shadow-[0_-4px_24px_rgba(31,27,22,0.25)] px-8 pt-7 pb-4" id="dlg" onClick={legacy("advance()")}>
          <div className="absolute -top-4 left-6 px-4 py-1 bg-ink text-paper-light font-kai text-[18px] tracking-[0.15em] rounded-[2px]" id="spName" />
          <p className="font-kai text-[19px] leading-[1.85] text-ink" id="dlgText" />
          <div className="absolute bottom-3 right-5 flex items-center gap-3 text-[12px] text-ink-400">
            <span className="hidden items-center gap-1 text-dai" id="aiTag">
              <iconify-icon icon="mdi:creation-outline" />
              墨灵续写
            </span>
            {' '}
            <span className="inline-flex items-center gap-1" id="dlgHint">
              点击继续
              <iconify-icon className="animate-bounce" icon="mdi:chevron-double-down" />
            </span>
          </div>
        </div>
        {/* 无事 */}
        <div className="hidden absolute inset-0 z-30 bg-paper/95 items-center justify-center" id="idle">
          <div className="text-center max-w-[520px]">
            <iconify-icon className="text-[56px] text-dai" icon="mdi:leaf-maple" />
            <p className="font-kai text-[30px] mt-2">宅中暂安</p>
            <p className="mt-2 text-[15px] text-ink-600 leading-relaxed">
              廊下只有洒扫的婢女，风过竹帘。下一桩宅事尚在酝酿——
              <b className="text-zhu" id="idleNext" />
              。排定本旬日程并结旬，事端自会浮出。
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <a className="px-6 py-2.5 bg-ink text-paper-light rounded-[3px]" href="#/schedule">去排日程</a>
              {' '}
              <a className="px-6 py-2.5 border border-ink/30 rounded-[3px]" href="#/mansion">回后宅</a>
            </div>
          </div>
        </div>
        {/* 结算 */}
        <div className="hidden absolute inset-0 z-40 bg-ink/65 items-center justify-center" id="settle">
          <div className="w-[640px] max-h-[92%] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-ink text-paper-light flex items-center gap-3">
              <iconify-icon className="text-[26px] text-zhu-light" icon="mdi:seal" />
              <p className="font-kai text-[22px]">宅事结算</p>
              <span className="text-[13px] opacity-80" id="stName" />
              {' '}
              <span className="ml-auto px-2 py-[2px] text-[12px] border border-paper-dark/50 rounded-[2px]" id="stTag" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <p className="font-kai text-[16px] leading-[1.9]" id="stText" />
              <p className="mt-4 text-[12px] text-ink-400 tracking-widest">数值变化</p>
              <div className="mt-2 grid grid-cols-3 gap-2" id="stDiff" />
              <p className="mt-4 text-[12px] text-ink-400 tracking-widest">位份与心结</p>
              <ul className="mt-1 text-[14px] space-y-1" id="stRank" />
            </div>
            <div className="px-6 py-4 border-t border-dashed border-ink/20 flex justify-end gap-3">
              <a className="px-4 py-2 border border-ink/30 rounded-[3px] text-[14px]" href="#/roster">查位份册</a>
              {' '}
              <a className="px-4 py-2 border border-ink/30 rounded-[3px] text-[14px]" href="#/mansion">回后宅</a>
              {' '}
              <a className="px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]" href="#/schedule">排下一旬</a>
            </div>
          </div>
        </div>
      </main>
    </LegacyPage>
  );
}
