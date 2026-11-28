import { useLayoutEffect, useState, type ReactNode } from 'react';

/** 1280×720 舞台，按窗口等比缩放（与原各页 #stage 一致）。人生之幕等浮层挂在 #stage 上。 */
export function Stage({ column, children }: { column: boolean; children: ReactNode }) {
  const [k, setK] = useState(1);
  useLayoutEffect(() => {
    const fit = () => setK(Math.min(window.innerWidth / 1280, window.innerHeight / 720));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return (
    <div
      id="stage"
      className={'absolute left-1/2 top-1/2 w-[1280px] h-[720px] origin-center overflow-hidden bg-paper text-ink' + (column ? ' flex flex-col' : '')}
      style={{ transform: `translate(-50%, -50%) scale(${k})` }}
    >
      {children}
    </div>
  );
}
