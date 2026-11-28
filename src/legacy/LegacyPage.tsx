import { useLayoutEffect, useMemo, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { gameBridge } from '../app/gameStore';
import { currentSearch, navigate, referrer, reload, replaceUrl, type PageId } from '../app/router';
import { runLegacyPage, type LegacyCtx } from './runtime';

/** 页面骨架（JSX）挂载后，运行该页的原版控制器；卸载时清理。 */
export function LegacyPage({
  page,
  controller,
  withCore = true,
  outside,
  children,
}: {
  page: PageId;
  controller: string;
  withCore?: boolean;
  /** 原页面中位于舞台之外的内容（如墨灵 AI 配置弹层） */
  outside?: ReactNode;
  children: ReactNode;
}) {
  const ctx = useMemo<LegacyCtx>(
    () => ({ page, navigate: (u, r) => navigate(u, r), replaceUrl, reload, search: currentSearch, referrer }),
    [page],
  );
  useLayoutEffect(() => {
    gameBridge.reset();
    const dispose = runLegacyPage(controller, ctx, { withCore });
    return () => {
      dispose();
      gameBridge.reset();
    };
  }, [controller, ctx, withCore]);
  return (
    <>
      {children}
      {outside && createPortal(outside, document.body)}
    </>
  );
}
