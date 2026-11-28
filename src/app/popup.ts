import { useSyncExternalStore } from 'react';

/* 局内弹窗：在当前页之上以内嵌框架打开另一页（独立运行，互不干扰），关闭后刷新当前页数据。 */
export type Popup = { hash: string; title: string } | null;

// 弹窗内页面：带 ?embed 或身处内嵌框架中（防止整页跳转丢掉参数后又显示顶栏）
export const EMBED = new URLSearchParams(location.search).has('embed') || isPopupFrame();
function isPopupFrame() {
  try {
    return window.frameElement?.getAttribute('data-wuyi-popup') === '1';
  } catch {
    return false;
  }
}

let cur: Popup = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function openPopup(hash: string, title: string) {
  cur = { hash, title };
  emit();
}
export function closePopup() {
  cur = null;
  emit();
}
export function usePopup() {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => cur,
  );
}

/** 弹窗标题（与菜单一致） */
export const POPUP_TITLE: Record<string, string> = {
  roster: '位份册', kid: '子嗣', match: '婚配', clans: '世家', clan: '世家谱牒',
  promote: '晋升', skills: '技艺', chronicle: '纪事', estate: '产业',
};

/** 弹窗内页面要回到舆图：通知外层关闭弹窗并跳转 */
export function exitEmbed(hash: string) {
  window.parent.postMessage({ wuyiPopup: 'exit', hash }, location.origin);
}
