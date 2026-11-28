import { LegacyPage } from '../legacy/LegacyPage';
import { legacy } from '../legacy/runtime';
import controller from '../legacy/controllers/promote.js?raw';

/** 晋升 · 月终议位 */
export default function PromotePage() {
  return (
    <LegacyPage page="promote" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_85%_15%,rgba(120,95,60,0.16),transparent_40%),radial-gradient(circle_at_5%_95%,rgba(60,50,40,0.14),transparent_45%)]" />
      {/* 考课状态条 */}
      <div className="relative z-10 shrink-0 mx-4 mt-3 px-4 py-2.5 rounded-[4px] flex items-center gap-3" id="statusBar" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4 pt-3">
        {/* 位份阶梯 */}
        <section className="flex-1 min-w-0 flex flex-col min-h-0">
          <div className="flex items-end gap-3 shrink-0">
            <h2 className="font-kai text-[28px] leading-none">后宅阶序</h2>
            <p className="text-[12px] text-ink-400">择一人，议其升黜</p>
          </div>
          <div className="mt-3 flex-1 min-h-0 overflow-y-auto space-y-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="ladder" />
        </section>
        {/* 议位 */}
        <section className="flex-[1.35] min-w-0 flex flex-col min-h-0">
          <div className="flex items-end gap-3 shrink-0">
            <h2 className="font-kai text-[28px] leading-none">议位</h2>
            <p className="text-[12px] text-ink-400">荐晋需合礼法、量私库；降黜立威，亦结深怨</p>
          </div>
          <div className="mt-3 flex-1 min-h-0 overflow-y-auto rounded-[4px] bg-paper-light/80 border border-ink/10 p-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="detail" />
        </section>
        {/* 记录与礼注 */}
        <aside className="w-[290px] shrink-0 flex flex-col min-h-0 gap-3">
          <div className="flex-1 min-h-0 flex flex-col rounded-[4px] bg-paper-light/80 border border-ink/10">
            <div className="px-3 py-2 border-b border-dashed border-ink/20 flex items-center gap-2">
              <iconify-icon className="text-jin text-[20px]" icon="mdi:script-text-outline" />
              <b className="font-kai text-[18px]">升黜簿</b>
            </div>
            <ul className="flex-1 min-h-0 overflow-y-auto p-3 space-y-2 text-[12px] leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="promoLog" />
          </div>
          <div className="shrink-0 rounded-[4px] bg-ink text-paper-light p-3 text-[12px] leading-relaxed">
            <p className="font-kai text-[16px] text-jin mb-1">礼制注</p>
            <p>媵为女君随嫁之妹侄，身份自来，非由妾晋，故良妾即妾之极位。〔考〕</p>
            <p className="mt-1">婢入妾列，须先由家主放免为良，方可称妾。〔考〕</p>
            <p className="mt-1 text-paper-dark">每至月终考课，女君可议一人升黜；郎君所请之自然升降，另载于旬终录。</p>
          </div>
        </aside>
      </main>
      {/* 议决结果 */}
      <div className="hidden absolute inset-0 z-40 bg-ink/60 items-center justify-center" id="resultMask">
        <div className="w-[520px] max-h-[86%] flex flex-col rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-6 py-4 bg-ink text-paper-light flex items-center gap-3">
            <iconify-icon className="text-[24px] text-zhu-light" icon="mdi:seal" />
            <p className="font-kai text-[22px]" id="resTitle">议决</p>
            <span className="ml-auto text-[13px] opacity-80" id="resDate" />
          </div>
          <ul className="flex-1 min-h-0 overflow-y-auto px-6 py-4 space-y-2 text-[14px] leading-relaxed [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="resList" />
          <div className="px-6 py-4 border-t border-dashed border-ink/20 flex items-center justify-end gap-3">
            <button className="px-4 py-2 border border-ink/30 rounded-[3px] text-[14px]" onClick={legacy("closeResult()")}>留在此处</button>
            <a className="px-4 py-2 border border-ink/30 rounded-[3px] text-[14px]" href="#/roster">查位份册</a>
            {' '}
            <a className="px-5 py-2 bg-zhu text-paper-light rounded-[3px] text-[14px]" href="#/schedule">排下一旬</a>
          </div>
        </div>
      </div>
    </LegacyPage>
  );
}
