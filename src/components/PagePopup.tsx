import { useEffect, useRef } from 'react';
import { closePopup, usePopup } from '../app/popup';
import { navigate, reload } from '../app/router';

/** 菜单诸页、女君人物页的弹窗容器。
 *  内嵌框架常驻并预先加载（空路由时不渲染页面），打开时只切换其路由，避免每次整站重载。 */
export function PagePopup() {
  const p = usePopup();
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin || e.data?.wuyiPopup !== 'exit') return;
      closePopup();
      if (!navigate(e.data.hash)) reload();
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, []);

  // 弹窗打开时隐藏底层页面的进度胶囊（其层级高于弹窗）
  useEffect(() => {
    document.documentElement.classList.toggle('popup-open', !!p);
  }, [p]);

  useEffect(() => {
    const w = frame.current?.contentWindow;
    if (!w) return;
    try {
      w.location.replace(p ? p.hash : '#');
    } catch {
      /* 框架尚未就绪 */
    }
  }, [p]);

  useEffect(() => {
    if (!p) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [p]);

  function close() {
    closePopup();
    reload(); // 弹窗内可能改动存档，回到当前页时以最新存档重绘
  }

  return (
    <div
      className={'absolute inset-0 z-[65] bg-ink/55 items-center justify-center ' + (p ? 'flex' : 'hidden')}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <div className="w-[1180px] h-[680px] flex flex-col rounded-[4px] bg-paper border border-ink/25 shadow-2xl overflow-hidden">
        <div className="shrink-0 h-[40px] px-4 flex items-center gap-2 bg-ink text-paper-light">
          <span className="font-kai text-[18px] tracking-[0.15em]">{p?.title}</span>
          <button className="ml-auto px-3 py-1 rounded-[3px] border border-paper-light/40 text-[13px] hover:bg-paper-light/10 flex items-center gap-1" onClick={close}>
            <iconify-icon icon="mdi:close" />合 上
          </button>
        </div>
        <iframe
          ref={frame}
          title="弹窗页面"
          data-wuyi-popup="1"
          className="flex-1 w-full border-0 bg-paper"
          src={location.pathname + '?embed=1'}
          onLoad={() => {
            // 预加载完成前就已点开的情形
            if (p && frame.current?.contentWindow) frame.current.contentWindow.location.replace(p.hash);
          }}
        />
      </div>
    </div>
  );
}
