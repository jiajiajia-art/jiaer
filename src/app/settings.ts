import { useSyncExternalStore } from 'react';

/* 游戏设置：首版只有剧情字号（本作暂无逐字显示，故不提供文字速度）。
 * 保存在 localStorage['wuyi_settings_v1']，刷新或重开后仍生效。 */

const KEY = 'wuyi_settings_v1';

export const FONT_SIZES = [
  { id: 's', name: '小', zoom: 0.9 },
  { id: 'm', name: '标准', zoom: 1 },
  { id: 'l', name: '大', zoom: 1.15 },
  { id: 'xl', name: '特大', zoom: 1.3 },
] as const;
export type FontSizeId = (typeof FONT_SIZES)[number]['id'];

type Settings = { fontSize: FontSizeId };

function load(): Settings {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null') || {};
    return { fontSize: FONT_SIZES.some((f) => f.id === v.fontSize) ? v.fontSize : 'm' };
  } catch {
    return { fontSize: 'm' };
  }
}

let settings = load();
let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

export function zoomOf(id: FontSizeId) {
  return FONT_SIZES.find((f) => f.id === id)?.zoom ?? 1;
}

function apply() {
  document.documentElement.style.setProperty('--wy-story-zoom', String(zoomOf(settings.fontSize)));
}
apply();
window.addEventListener('storage', (e) => {
  if (e.key === KEY) {
    settings = load();
    apply();
    emit();
  }
});

export function setFontSize(id: FontSizeId) {
  settings = { ...settings, fontSize: id };
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    /* 隐私模式下仅本次生效 */
  }
  apply();
  emit();
}

export function openSettings() {
  open = true;
  emit();
}
export function closeSettings() {
  open = false;
  emit();
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}
let snap = { settings, open };
export function useSettings() {
  return useSyncExternalStore(subscribe, () => {
    if (snap.settings !== settings || snap.open !== open) snap = { settings, open };
    return snap;
  });
}
