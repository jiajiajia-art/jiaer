import { useEffect, useRef } from 'react';
import { navigate, useRoute } from '../app/router';
import { GameGuide } from './GameGuide';
import { closeSettings, FONT_SIZES, setFontSize, useSettings, zoomOf } from '../app/settings';

/** 游戏设置弹层：封面与局内共用。只是覆盖在当前页面之上，关闭后页面、时辰与进度不变。 */
export function SettingsModal() {
  const { settings, open } = useSettings();
  const first = useRef<HTMLButtonElement>(null);
  const { route } = useRoute();

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && closeSettings();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="游戏设置"
      className="fixed inset-0 z-[70] bg-ink/50 flex items-center justify-center"
      onClick={(e) => e.target === e.currentTarget && closeSettings()}
    >
      <div className="w-[520px] max-h-[90vh] overflow-y-auto bg-paper-light border border-ink/30 rounded-[4px] shadow-2xl p-6 text-ink font-song">
        <div className="flex items-center gap-3">
          <iconify-icon icon="mdi:cog-outline" className="text-[22px] text-zhu" />
          <h3 className="font-kai text-[26px] flex-1">游戏设置</h3>
          <button aria-label="关闭设置" className="w-8 h-8 grid place-items-center rounded-[3px] hover:bg-ink/10" onClick={closeSettings}>
            <iconify-icon icon="mdi:close" className="text-[20px]" />
          </button>
        </div>
        <p className="mt-4 text-[12px] tracking-[0.3em] text-zhu">剧 情 字 号</p>
        <div className="mt-2 grid grid-cols-4 gap-2" role="radiogroup" aria-label="剧情字号">
          {FONT_SIZES.map((f) => {
            const on = f.id === settings.fontSize;
            return (
              <button
                key={f.id}
                ref={on ? first : undefined}
                role="radio"
                aria-checked={on}
                onClick={() => setFontSize(f.id)}
                className={'py-2 rounded-[3px] border font-kai text-[16px] ' + (on ? 'bg-ink text-paper-light border-ink' : 'border-ink/25 hover:bg-ink/5')}
              >
                {f.name}
              </button>
            );
          })}
        </div>
        <p className="mt-4 p-4 rounded-[3px] bg-paper border border-ink/15 font-kai text-[16px] leading-[1.9]" style={{ zoom: zoomOf(settings.fontSize) }}>
          阿家端坐中堂，目光自你面上缓缓掠过：“新妇既入我门，库钥便交与你了。”
        </p>
        <p className="mt-3 text-[12px] text-ink-400 leading-relaxed">字号作用于启卷故事、宅事对话、舆图叙话等剧情正文；选定即保存，刷新或重开游戏后仍生效。</p>
        <GameGuide />
        <div className="mt-5 flex items-center justify-end gap-3">
          {route.page !== 'home' && (
            <button
              className="mr-auto px-4 py-2 border border-ink/30 rounded-[3px] hover:bg-ink/5 flex items-center gap-1.5"
              onClick={() => {
                closeSettings();
                navigate('home');
              }}
            >
              <iconify-icon icon="mdi:home-outline" />
              返回封面
            </button>
          )}
          <button className="px-6 py-2 bg-ink text-paper-light rounded-[3px] tracking-[0.2em]" onClick={closeSettings}>
            返 回
          </button>
        </div>
      </div>
    </div>
  );
}
