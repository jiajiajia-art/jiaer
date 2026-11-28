import { useEffect, useRef, useState } from 'react';
import { useGame } from '../app/gameStore';
import { MENU } from '../app/pages';
import type { PageId } from '../app/router';
import { openSettings } from '../app/settings';
import { openPopup } from '../app/popup';

/** 局内顶栏：家徽、女君与日期、五项数值、「☰」菜单（含游戏设置）。各局内页面共用。 */
export function GameHeader({ current }: { current: PageId }) {
  const { header: h } = useGame();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => setOpen(false), [current]);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('click', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('click', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const stat = (title: string, icon: string, tone: string, label: string, v: number | undefined, unit = '') => (
    <span className="flex items-center gap-1 px-2 py-1 rounded-[3px] bg-ink/5" title={title}>
      <iconify-icon className={tone} icon={icon} />
      {label}
      <b>{v ?? ''}</b>
      {unit}
    </span>
  );

  // 府中即场景踩点：顶栏透明，只留最右的菜单，地点名与舆图由场景自绘，不被遮挡
  const scene = current === 'schedule';

  return (
    <header
      className={
        'flex items-center gap-4 whitespace-nowrap ' +
        (scene
          ? 'absolute z-[55] top-0 right-0 pt-[13px] pr-5 pointer-events-none'
          : 'relative z-50 shrink-0 h-[58px] px-5 border-b border-ink/15 bg-paper-light/70')
      }
    >
      {!scene && (
        <>
      {/* z-50：高于各页内遮罩（宅中暂安、结算等 z-30/40），保证菜单始终可点；低于 AI 配置(60)/设置(70)弹窗 */}
      <div className="flex items-center gap-2 shrink-0 select-none cursor-default">
        <span className="w-8 h-8 bg-zhu text-paper-light font-kai text-[12px] leading-[12px] grid place-items-center rounded-[3px]">
          晋<br />宅
        </span>
        <span className="font-kai text-[21px] tracking-[0.15em]">乌衣深院</span>
      </div>
      <button type="button" title="查看女君人物" onClick={() => openPopup('#/roster', '女君 · 人物')} className="text-left px-1.5 -mx-1.5 py-0.5 rounded-[3px] hover:bg-ink/10 text-[12px] text-ink-600 leading-tight shrink-0">
        <p>{h?.name} · 女君</p>
        <p>
          <b className="text-ink text-[13px]">{h ? `${h.age}岁` : ''}</b>
        </p>
      </button>
      <div className="flex items-center gap-2 text-[12px]">
        {stat('主中馈之威', 'mdi:shield-crown-outline', 'text-zhu', '威望', h?.wei)}
        {stat('宗族与士林之评', 'mdi:feather', 'text-dai', '贤名', h?.xian)}
        {stat('郎君之宠', 'mdi:heart-outline', 'text-zhu', '宠', h?.chong)}
        {stat('阿家之意', 'mdi:home-heart', 'text-jin', '阿家', h?.jia)}
        {stat('女君私库', 'mdi:treasure-chest-outline', 'text-jin', '', h?.zi, '缗')}
      </div>
      {/* 页面状态位：府中舆图写入所在与时辰（日期只在时辰栏显示，避免重复） */}
        </>
      )}
      <div className={'ml-auto flex items-center gap-3 text-[12px]' + (scene ? ' hidden' : '')} id="hdrStatus" />
      <div className="relative shrink-0 pointer-events-auto" ref={ref}>
        <button
          aria-expanded={open}
          aria-label="打开页面菜单"
          title="菜单"
          className={
            'w-9 h-9 grid place-items-center rounded-[3px] border ' +
            (scene ? 'bg-ink/60 text-paper-light border-paper-light/30 hover:bg-ink/80' : 'border-ink/30 hover:bg-ink/10')
          }
          onClick={() => setOpen((o) => !o)}
        >
          <iconify-icon className="text-[20px]" icon="mdi:menu" />
        </button>
        {open && (
          <nav
            aria-label="菜单"
            className="flex absolute right-0 top-[calc(100%+10px)] w-[248px] flex-col gap-[2px] p-2 rounded-[4px] bg-paper-light border border-ink/20 shadow-[0_12px_30px_rgba(31,27,22,0.28)] z-50"
          >
            <p className="px-3 pt-1 pb-2 mb-1 text-[11px] tracking-[0.4em] text-zhu border-b border-dashed border-ink/20">菜 单</p>
            {MENU.map((m) => {
              const on = m.id === current;
              return (
                <a
                  key={m.id}
                  href={'#/' + m.id}
                  aria-current={on ? 'page' : undefined}
                  onClick={(e) => {
                    setOpen(false);
                    // 舆图为主界面；宅事是场景剧情，整页进入；其余诸页以弹窗打开
                    if (m.id !== 'schedule' && m.id !== 'event' && !on) {
                      e.preventDefault();
                      openPopup('#/' + m.id, m.label);
                    }
                  }}
                  className={
                    'flex items-center gap-2 rounded-[3px] ' +
                    (m.sub ? 'pl-9 pr-3 py-1.5 text-[13px] ' : 'px-3 py-2 text-[14px] ') +
                    (on ? 'bg-ink text-paper-light' : 'hover:bg-ink/10')
                  }
                >
                  <iconify-icon className={(m.sub ? 'text-[16px]' : 'text-[18px]') + (on ? '' : ' text-zhu')} icon={m.icon} />
                  <span className={'flex-1 font-kai ' + (m.sub ? 'text-[15px]' : 'text-[16px]')}>{m.label}</span>
                  <span className={'text-[11px] ' + (on ? 'text-paper-dark/70' : 'text-ink-400')}>{m.hint}</span>
                </a>
              );
            })}
            {current === 'schedule' && (
              <div className="mt-1 pt-1 border-t border-dashed border-ink/20 flex flex-col gap-[2px]">
                {[
                  { t: 'lord', label: '郎君', icon: 'mdi:account-heart-outline', hint: '心意' },
                  { t: 'bag', label: '囊箧', icon: 'mdi:treasure-chest-outline', hint: '随身' },
                ].map((b) => (
                  <button
                    key={b.t}
                    type="button"
                    className="flex items-center gap-2 px-3 py-2 rounded-[3px] hover:bg-ink/10 text-[14px] text-left"
                    onClick={() => {
                      setOpen(false);
                      (window as unknown as { setTab?: (t: string) => void }).setTab?.(b.t);
                    }}
                  >
                    <iconify-icon className="text-[18px] text-zhu" icon={b.icon} />
                    <span className="flex-1 font-kai text-[16px]">{b.label}</span>
                    <span className="text-[11px] text-ink-400">{b.hint}</span>
                  </button>
                ))}
              </div>
            )}
            <button
              type="button"
              className="mt-1 pt-2 flex items-center gap-2 px-3 py-2 rounded-[3px] hover:bg-ink/10 text-[14px] text-left border-t border-dashed border-ink/20"
              onClick={() => {
                setOpen(false);
                openSettings();
              }}
            >
              <iconify-icon className="text-[18px] text-zhu" icon="mdi:cog-outline" />
              <span className="flex-1 font-kai text-[16px]">游戏设置</span>
              <span className="text-[11px] text-ink-400">字号</span>
            </button>
          </nav>
        )}
      </div>
    </header>
  );
}
