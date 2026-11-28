import { useSyncExternalStore } from 'react';
import { coreText } from '../legacy/runtime';

/* 存档与顶栏/时辰栏数据源。
 * 存档仍是原版的 localStorage['wuyi_jin_save_v1']，读写逻辑全部沿用原页面控制器。
 * React 只订阅：存档写入、页面调用 renderTop(S) 推送的内存快照、踩点页推送的时辰。 */

export const SAVE_KEY = 'wuyi_jin_save_v1';
export const XUN_SHI = 12;

export type HeaderInfo = {
  name: string;
  date: string;
  age: number;
  wei: number;
  xian: number;
  chong: number;
  jia: number;
  zi: number;
};
export type ClockInfo = { date: string; left: number };
export type GameSnapshot = { header: HeaderInfo | null; clock: ClockInfo | null };

type Save = {
  year: number;
  month: number;
  xun: number;
  turn?: number;
  walk?: { turn?: number; left?: number };
  me: { age?: number; wei: number; xian: number; chong: number; jia: number; zi: number };
};

function derive(s: Save | null): GameSnapshot {
  if (!s || !s.me) return { header: null, clock: null };
  let date = '';
  let name = '';
  try {
    date = coreText.dateStr(s);
    name = coreText.meName(s);
  } catch {
    /* 旧存档缺字段时留空 */
  }
  const left = s.walk && s.walk.turn === s.turn && typeof s.walk.left === 'number' ? s.walk.left : XUN_SHI;
  return {
    header: { name, date, age: s.me.age || 23, wei: s.me.wei, xian: s.me.xian, chong: s.me.chong, jia: s.me.jia, zi: s.me.zi },
    clock: { date, left },
  };
}

function readSave(): Save | null {
  try {
    return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
  } catch {
    return null;
  }
}

let base = derive(readSave());
let clockOverride: ClockInfo | null = null;
let snapshot: GameSnapshot = base;
const subs = new Set<() => void>();

function same(a: unknown, b: unknown) {
  return JSON.stringify(a) === JSON.stringify(b);
}
function publish() {
  const next = { header: base.header, clock: clockOverride || base.clock };
  if (same(next, snapshot)) return;
  snapshot = next;
  subs.forEach((f) => f());
}

/** 存档写入（任一页面、同页或其他标签页） */
function fromStorage() {
  base = derive(readSave());
  publish();
}

let patched = false;
export function installSaveWatcher() {
  if (patched) return;
  patched = true;
  const orig = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k: string, v: string) {
    orig.call(this, k, v);
    if (this === window.localStorage && k === SAVE_KEY) queueMicrotask(fromStorage);
  };
  const origRemove = Storage.prototype.removeItem;
  Storage.prototype.removeItem = function (k: string) {
    origRemove.call(this, k);
    if (this === window.localStorage && k === SAVE_KEY) queueMicrotask(fromStorage);
  };
  window.addEventListener('storage', (e) => {
    if (e.key === SAVE_KEY) fromStorage();
  });
}

export const gameBridge = {
  /** 页面 renderTop(S)：以内存中的存档为准刷新顶栏与时辰栏 */
  live(s: Save) {
    base = derive(s);
    publish();
  },
  /** 踩点页 renderClock()：以本页行程为准 */
  clock(c: ClockInfo) {
    clockOverride = { date: c.date, left: c.left };
    publish();
  },
  /** 换页时清除页面推送，回到存档 */
  reset() {
    clockOverride = null;
    fromStorage();
  },
};

function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}
export function useGame() {
  return useSyncExternalStore(subscribe, () => snapshot);
}
