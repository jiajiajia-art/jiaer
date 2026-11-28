import { useEffect } from 'react';
import { LegacyPage } from '../legacy/LegacyPage';
import { legacy, legacySubmit } from '../legacy/runtime';
import controller from '../legacy/controllers/schedule.js?raw';

/** 府中舆图：全府院落总览 + 踩点行动（移步、叙话、行事）合一 */
export default function SchedulePage() {
  // 顶栏状态位由本页写入，离开时清空
  useEffect(() => () => { const el = document.getElementById('hdrStatus'); if (el) el.innerHTML = ''; document.documentElement.classList.remove('in-scene'); }, []);
  return (
    <LegacyPage page="schedule" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_85%_15%,rgba(120,95,60,0.16),transparent_40%),radial-gradient(circle_at_5%_95%,rgba(60,50,40,0.14),transparent_45%)]" />
      {/* 府中舆图：弹窗查看，主界面为所在场景 */}
      <div className="hidden absolute inset-0 z-[35] bg-ink/55 items-center justify-center" id="mapPop" onClick={legacy("if(event.target===this)closeMap()")}>
        <div className="relative w-[1180px] max-w-[96%] h-[660px] max-h-[94%] flex flex-col rounded-[4px] bg-paper border border-ink/25 shadow-2xl overflow-hidden">
          <button className="absolute right-3 top-3 z-20 px-3 py-1 rounded-[3px] border border-ink/30 text-[13px] flex items-center gap-1 hover:bg-ink/10" onClick={legacy("closeMap()")}>
            <iconify-icon icon="mdi:close" />合 上
          </button>
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4 pt-3">
        {/* 大地图踩点 */}
        <section className="w-[700px] shrink-0 flex flex-col min-h-0">
          <div className="flex items-end gap-3 shrink-0">
            <h2 className="font-kai text-[28px] leading-none shrink-0">府中舆图</h2>
            <p className="min-w-0 truncate text-[12px] text-ink-400">双击地点即移步</p>
            <span className="ml-auto mr-[84px] shrink-0" id="aiPill" />
            <button className="shrink-0 px-2.5 py-1 rounded-[3px] border border-ink/30 text-[13px] flex items-center gap-1 hover:bg-ink/10" onClick={legacy("showAtlas()")} title="全部分卷、地点、人物与规则">
              <iconify-icon icon="mdi:book-open-variant" />
              舆图志
            </button>
          </div>
          <div className="relative mt-3 flex-1 min-h-0 rounded-[4px] border border-ink/15 overflow-hidden bg-[radial-gradient(circle_at_30%_25%,#f6efdf,#e2d4b6_75%)]" id="map" />
        </section>
        {/* 所在 · 行迹 */}
        <section className="flex-1 min-w-0 flex flex-col min-h-0">
          <div className="shrink-0 flex items-center gap-1 text-[14px]">
            <button className="px-3 py-1.5 rounded-[3px] flex items-center gap-1 bg-ink text-paper-light" id="tab-place" onClick={legacy("placeTab()")}>
              <iconify-icon icon="mdi:home-group" />
              全府
            </button>
            <a className="ml-auto text-[12px] text-zhu flex items-center gap-1 hover:underline" href="#/chronicle">
              <iconify-icon icon="mdi:family-tree" />
              子孙谱
              <b id="askCnt" />
            </a>
          </div>
          <div className="mt-2 flex-1 min-h-0 overflow-y-auto overflow-x-hidden space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pane-place" />
        </section>
      </main>
        </div>
      </div>
      {/* 身处之地：场景视图（背景 + 立绘 + 物件 + 旁白），覆盖舆图 */}
      <div className="hidden absolute inset-0 z-30 flex-col overflow-hidden bg-ink" id="sceneView" />
      {/* 院落详情：点舆图地点后弹出 */}
      <div className="hidden absolute inset-0 z-[38] bg-ink/50 items-center justify-center" id="placeMask" onClick={legacy("if(event.target===this)closePlace()")}>
        <div className="relative w-[640px] max-h-[88%] flex flex-col rounded-[4px] bg-paper border border-ink/20 shadow-2xl overflow-hidden">
          <button className="absolute right-2 top-2 z-10 w-8 h-8 grid place-items-center rounded-[3px] text-ink-400 hover:bg-ink/10 hover:text-zhu" aria-label="关闭" onClick={legacy("closePlace()")}>
            <iconify-icon className="text-[20px]" icon="mdi:close" />
          </button>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-3 pb-3 pt-11 space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="placeBody" />
        </div>
      </div>
      <div className="hidden absolute inset-0 z-30 bg-ink/50 items-center justify-center" id="lordMask" onClick={legacy("if(event.target===this)closeMask('lordMask')")}>
        <div className="w-[640px] max-h-[88%] flex flex-col rounded-[4px] bg-paper border border-ink/20 shadow-2xl overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-ink text-paper-light flex items-center gap-2">
            <iconify-icon className="text-[20px] text-jin" icon="mdi:account-heart-outline" />
            <p className="font-kai text-[19px]">郎君</p>
            <button className="ml-auto px-3 py-1 border border-paper-light/40 rounded-[3px] text-[13px] hover:bg-paper-light/10" onClick={legacy("closeMask('lordMask')")}>合 上</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pane-lord" />
        </div>
      </div>
      <div className="hidden absolute inset-0 z-30 bg-ink/50 items-center justify-center" id="bagMask" onClick={legacy("if(event.target===this)closeMask('bagMask')")}>
        <div className="w-[640px] max-h-[88%] flex flex-col rounded-[4px] bg-paper border border-ink/20 shadow-2xl overflow-hidden">
          <div className="shrink-0 px-4 py-2.5 bg-ink text-paper-light flex items-center gap-2">
            <iconify-icon className="text-[20px] text-jin" icon="mdi:treasure-chest-outline" />
            <p className="font-kai text-[19px]">囊箧</p>
            <button className="ml-auto px-3 py-1 border border-paper-light/40 rounded-[3px] text-[13px] hover:bg-paper-light/10" onClick={legacy("closeMask('bagMask')")}>合 上</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-3 space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="pane-bag" />
        </div>
      </div>
      {/* 结旬结果 */}
      <div className="hidden absolute inset-0 z-40 bg-ink/60 items-center justify-center" id="resultMask">
        <div className="w-[560px] max-h-[86%] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-6 py-4 bg-ink text-paper-light flex items-center gap-3">
            <iconify-icon className="text-[24px] text-jin" icon="mdi:script-text-outline" />
            <p className="font-kai text-[22px]">旬终录</p>
            <span className="ml-auto text-[13px] opacity-80" id="resDate" />
          </div>
          <ul className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-2 text-[14px] leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="resList" />
          <div className="px-6 py-4 border-t border-dashed border-ink/20 flex items-center gap-3">
            <div className="flex-1 text-[13px]" id="resEv" />
            <a className="hidden px-4 py-2 bg-jin text-paper-light rounded-[3px] text-[14px] items-center gap-1" href="#/promote" id="resPromo">
              <iconify-icon icon="mdi:seal-variant" />
              月终议位
            </a>
            {' '}
            <a className="hidden px-4 py-2 bg-dai text-paper-light rounded-[3px] text-[14px]" href="#/chronicle" id="resAsk">家事 · 纪事</a>
            {' '}
            
            {' '}
            <a className="px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]" href="#/event" id="resGoEv" title="宅事已发，须先处置才能结下一旬">处置宅事</a>
            <button className="px-4 py-2 border border-ink/30 rounded-[3px] text-[14px]" onClick={legacy("document.getElementById('resultMask').classList.add('hidden');document.getElementById('resultMask').classList.remove('flex');")} title="关闭本录，回到舆图开始新一旬">开始新旬</button>
          </div>
        </div>
      </div>
      {/* 舆图志 */}
      <div className="hidden absolute inset-0 z-40 bg-ink/60 items-center justify-center" id="atlasMask" onClick={legacy("if(event.target===this)showAtlas(false)")}>
        <div className="w-[860px] max-h-[88%] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-6 py-3 bg-ink text-paper-light flex items-center gap-3 shrink-0">
            <iconify-icon className="text-[24px] text-jin" icon="mdi:book-open-variant" />
            <p className="font-kai text-[22px]">舆图志</p>
            <span className="text-[12px] opacity-70">东晋永和 · 府中、建康与郡望</span>
            <button className="ml-auto px-4 py-1.5 border border-paper-light/40 rounded-[3px] text-[13px] hover:bg-paper-light/10" onClick={legacy("showAtlas(false)")}>合 卷</button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="atlasBody" />
        </div>
      </div>
      {/* 叙话（AI / 模拟） */}
      <div className="hidden absolute inset-0 z-40 bg-ink/60 items-center justify-center" id="talkMask">
        <div className="w-[820px] h-[600px] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-5 py-3 bg-ink text-paper-light flex items-center gap-3 shrink-0">
            <span className="w-11 h-11 rounded-full grid place-items-center font-kai text-[20px] text-paper-light shrink-0" id="tkAva" />
            <div className="min-w-0">
              <p className="font-kai text-[20px] leading-tight" id="tkName" />
              <p className="text-[12px] opacity-80 truncate" id="tkSub" />
            </div>
            <span className="ml-auto text-[12px] px-2 py-1 rounded-[3px] flex items-center gap-1 shrink-0" id="tkMode" />
            <button className="px-4 py-1.5 border border-paper-light/40 rounded-[3px] text-[13px] hover:bg-paper-light/10 shrink-0" onClick={legacy("closeTalk()")}>告 退</button>
          </div>
          <div className="shrink-0 px-5 py-2 text-[12px] text-ink-600 leading-relaxed border-b border-dashed border-ink/20 bg-paper/60" id="tkInfo" />
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-5 py-4 space-y-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="tkBox" />
          <div className="shrink-0 px-5 py-3 border-t border-dashed border-ink/20">
            <div className="flex flex-wrap gap-1.5 mb-2" id="tkQuick" />
            <form className="flex gap-2" onSubmit={legacySubmit("return sendTalk(event)")}>
              <input autoComplete="off" className="flex-1 min-w-0 px-3 py-2 bg-paper border border-ink/25 rounded-[3px] text-[14px] outline-none focus:border-zhu" id="tkIn" maxLength={120} placeholder="以女君口吻说话，如：近来院中可还缺些什么？" />
              <button className="px-6 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px] tracking-[0.2em] disabled:opacity-40" id="tkSend">言</button>
            </form>
            <p className="mt-1.5 text-[11px] text-ink-400" id="tkHint" />
          </div>
        </div>
      </div>
      <div className="hidden absolute left-1/2 bottom-[90px] -translate-x-1/2 z-50 w-max max-w-[640px] px-5 py-2.5 rounded-[3px] bg-ink text-paper-light text-[14px] leading-relaxed text-center whitespace-normal break-words shadow-xl" id="toast" />
    </LegacyPage>
  );
}
