import { LegacyPage } from '../legacy/LegacyPage';
import controller from '../legacy/controllers/skills.js?raw';

/** 技艺 · 修习与技艺树 */
export default function SkillsPage() {
  return (
    <LegacyPage page="skills" controller={controller}>
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(circle_at_50%_0%,rgba(120,95,60,0.14),transparent_45%)]" />
      <div className="relative z-10 shrink-0 mx-4 mt-3 flex items-center gap-3" id="skHead" />
      <main className="relative z-10 flex-1 min-h-0 flex gap-4 p-4 pt-3">
        <div className="flex-[3] min-w-0 flex gap-3 min-h-0" id="skTree" />
        <aside className="w-[300px] shrink-0 flex flex-col gap-3 min-h-0">
          <div className="rounded-[4px] bg-paper-light/85 border border-ink/10 p-4 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" id="skDetail" />
          <div className="shrink-0 rounded-[4px] bg-ink text-paper-light p-3 text-[12px] leading-relaxed">
            <p className="font-kai text-[16px] text-jin mb-1">修习之法</p>
            <p>琴心：研墨、请郎君、侍郎君晨起、亲送夜宵、叙话投契、泛舟。</p>
            <p className="mt-1">中馈：理中馈、巡行、受晨省、召管事回话、定诸院月例。</p>
            <p className="mt-1">岐黄：读书、礼佛、施粥、定省、教养儿女。</p>
            <p className="mt-1">机变：暗查、听风闻、拜访世家、召集族中议事、朝见。</p>
            <p className="mt-2 text-paper-dark">第三层为流派，择一则另一永闭。一生难以尽习，须定你的路数。</p>
          </div>
        </aside>
      </main>
      <div className="hidden absolute left-1/2 top-24 -translate-x-1/2 z-40 px-6 py-3 rounded-[3px] bg-ink text-paper-light font-kai text-[20px] shadow-2xl" id="skFlash" />
    </LegacyPage>
  );
}
