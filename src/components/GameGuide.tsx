const SECTIONS: { title: string; items: string[] }[] = [
  { title: '妾室地位', items: ['妾室养成界面里亦有说明提示。地位没有必须高、必须低之说，全看你自己。'] },
  { title: '丈夫好感', items: ['丈夫可以决定给每个子女的资源；子女的许多愿望与成就都需要丈夫好感，不分嫡庶。'] },
  {
    title: '自由度说明',
    items: [
      '怀孕生男生女、其他角色想做什么、喜欢谁，这些不由你操控——现实里你不是上帝，只是其中一人。',
      '你能随心的，是如何养育孩子、如何处理各个事件、与哪个角色交好或结仇。',
      '高自由度是在合理逻辑范围内的自由度，如此剧情体验方佳。',
      '你所扮演的，是养出不同的孩子，与每个世家发展出不一样的剧情；每个孩子都有各自的人生、婚嫁与事业。',
    ],
  },
  {
    title: '攻略小贴士',
    items: [
      '没有标准数值，随意玩，善恶皆可，数值高低都有相应剧情。',
      '女主寿命在六十至一百岁之间，依纪事、女主属性与儿孙状况综合判定不同结局。',
      '不同纪事会展开不同的支线与结局。',
      '儿孙两辈人的性别角色皆为固定，并非随机；唯嫡长孙与嫡长孙女为随机，这对后续剧情有影响。',
      '本作设定为高自由加宿命感：每个角色都有其宿命，你只能在合理范围内改变、影响。比如女儿宿命本有二子一女，但因其性格属性与家族影响，可能只生下一子。',
      '每个世家都会随时代而有质变，其他世家的宿命你只能做看客。风水轮流转：宿敌可能成姻缘，世交可能变宿敌，富贵之家可能落魄，平凡之家可能尊贵。',
    ],
  },
];

/** 游戏说明：玩法与自由度、攻略小贴士。嵌在设置弹层中，封面与局内皆可查看。 */
export function GameGuide() {
  return (
    <details className="mt-5 group border-t border-ink/15 pt-4">
      <summary className="cursor-pointer list-none flex items-center gap-2 text-[12px] tracking-[0.3em] text-zhu">
        <iconify-icon icon="mdi:book-open-page-variant-outline" className="text-[16px]" />
        <span className="flex-1">游 戏 说 明</span>
        <iconify-icon icon="mdi:chevron-down" className="text-[18px] transition-transform group-open:rotate-180" />
      </summary>
      <div className="mt-3 space-y-4">
        {SECTIONS.map((s) => (
          <section key={s.title}>
            <h4 className="font-kai text-[18px] border-l-2 border-zhu pl-2">{s.title}</h4>
            <ol className="mt-1.5 space-y-1.5 text-[13px] leading-[1.8] text-ink/85">
              {s.items.map((t, i) => (
                <li key={i} className="flex gap-2">
                  {s.items.length > 1 && <span className="text-zhu font-kai shrink-0">{'一二三四五六七八'[i]}、</span>}
                  <span>{t}</span>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </details>
  );
}
