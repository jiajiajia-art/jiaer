import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useGame, XUN_SHI } from '../app/gameStore';

/* 时辰栏 · 唯一公共组件
 * 所有局内页面（府中舆图、宅事……）都渲染这一份。修改高度、颜色、间距、
 * 高亮或文案，只改本文件，所有页面同步生效。 */

const SHI = ['卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑', '寅'];
const PH = ['晨', '昼', '暮', '夜'];
const RULE =
  '卯辰巳为晨、午未申为昼、酉戌亥为暮、子丑寅为夜。院内相邻一时辰，曲廊二时辰；出府往桃叶渡、东市二时辰，瓦官寺三时辰；叙话一次一时辰，诸事一至三时辰不等。';

const STYLE = {
  bar: 'relative z-[15] shrink-0 h-[28px] px-5 flex items-center gap-3 whitespace-nowrap border-b border-ink/15 bg-paper/90 text-[12px]',
  grid: 'flex-1 min-w-0 grid grid-cols-12 gap-1',
  cell: 'h-[20px] rounded-[2px] grid place-items-center text-[12px] leading-none font-kai',
  past: 'bg-ink/15 text-ink-400 line-through',
  now: 'bg-zhu text-paper-light', // 当前时辰高亮
  next: 'bg-paper border border-ink/15',
};

export function ClockBar() {
  const { clock } = useGame();
  const [open, setOpen] = useState(false);
  if (!clock) return null;
  const left = clock.left;
  const u = XUN_SHI - left;
  return (
    <>
    <div id="clock" className={STYLE.bar + ' cursor-pointer hover:bg-paper-dark/40'} title="查看时辰详情" onClick={() => setOpen(true)}>
      <span className="flex items-center gap-1.5 shrink-0">
        <iconify-icon icon="mdi:clock-time-four-outline" className="text-zhu text-[16px]" />
        <b className="font-kai text-[14px] text-ink">{clock.date}</b>
        <span className="text-ink-600">{left ? `今${SHI[Math.min(11, u)]}时 · ${PH[Math.min(3, Math.floor(u / 3))]}` : '十二时辰已尽'}</span>
      </span>
      <div className={STYLE.grid}>
        {SHI.map((s, i) => {
          const st = i < u ? '已过' : i === u ? '当前' : '未到';
          return (
            <div
              key={s}
              title={`${s}时 · ${PH[Math.floor(i / 3)]} · ${st}`}
              aria-current={i === u ? 'time' : undefined}
              className={STYLE.cell + ' ' + (i < u ? STYLE.past : i === u ? STYLE.now : STYLE.next)}
            >
              {s}
            </div>
          );
        })}
      </div>
      <span className="shrink-0 text-[12px]">
        余 <b className="text-zhu text-[15px]">{left}</b> / {XUN_SHI} 时辰
      </span>
      <span tabIndex={0} className="relative group shrink-0 flex items-center gap-0.5 text-ink-400 hover:text-zhu focus:text-zhu outline-none cursor-help" aria-label={RULE}>
        <iconify-icon icon="mdi:information-outline" className="text-[15px]" />
        时辰规矩
        <span className="hidden group-hover:block group-focus:block absolute right-0 top-[calc(100%+6px)] w-[380px] whitespace-normal p-3 rounded-[4px] bg-paper-light border border-ink/20 shadow-[0_10px_24px_rgba(31,27,22,0.22)] text-[12px] text-ink-600 leading-relaxed z-40">
          <b className="block mb-1 font-kai text-[14px] text-zhu">时辰规矩</b>
          {RULE}
        </span>
      </span>
    </div>
    {open && document.getElementById('stage') && createPortal(
      <div className="absolute inset-0 z-[66] bg-ink/55 flex items-center justify-center" onClick={(e) => e.target === e.currentTarget && setOpen(false)}>
        <div className="w-[560px] rounded-[4px] bg-paper-light border border-ink/20 shadow-2xl overflow-hidden">
          <div className="px-5 py-3 bg-ink text-paper-light flex items-center gap-2">
            <iconify-icon className="text-[22px] text-jin" icon="mdi:clock-time-four-outline" />
            <p className="font-kai text-[20px]">时辰详情</p>
            <span className="text-[12px] opacity-80">{clock.date}</span>
            <button className="ml-auto px-3 py-1 border border-paper-light/40 rounded-[3px] text-[13px] hover:bg-paper-light/10" onClick={() => setOpen(false)}>合 上</button>
          </div>
          <div className="px-5 py-4">
            <p className="text-[14px]">
              {left ? <>此刻 <b className="font-kai text-zhu text-[18px]">{SHI[Math.min(11, u)]}时</b> · {PH[Math.min(3, Math.floor(u / 3))]}，</> : '十二时辰已尽，'}
              本旬已用 <b>{u}</b> 时辰，尚余 <b className="text-zhu">{left}</b> 时辰。
            </p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {PH.map((ph, pi) => (
                <div key={ph} className="rounded-[3px] border border-ink/15 bg-paper/60 p-2">
                  <p className="font-kai text-[15px] text-ink-600 mb-1">{ph}</p>
                  {SHI.slice(pi * 3, pi * 3 + 3).map((sh, k) => {
                    const i = pi * 3 + k;
                    return (
                      <div key={sh} className={'mt-1 px-2 py-1 rounded-[2px] text-[12px] flex justify-between ' + (i < u ? STYLE.past : i === u ? STYLE.now : STYLE.next)}>
                        <span className="font-kai">{sh}时</span>
                        <span>{i < u ? '已过' : i === u ? '当前' : '未到'}</span>
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
            <p className="mt-3 text-[12px] text-ink-600 leading-relaxed"><b className="text-zhu font-kai text-[14px]">时辰规矩 </b>{RULE}酉时府中来催，亥时坊门将闭，子时未归即为犯夜。</p>
          </div>
        </div>
      </div>,
      document.getElementById('stage')!,
    )}
    </>
  );
}
