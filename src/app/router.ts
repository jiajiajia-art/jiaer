import { useSyncExternalStore } from 'react';
import { EMBED, POPUP_TITLE, exitEmbed, openPopup } from './popup';

/* 单页路由：#/页面?参数。原 HTML 的 "xxx.html?id=…" 链接与 location 赋值都在此统一转换。 */

export const PAGE_IDS = ['home', 'schedule', 'event', 'roster', 'kid', 'match', 'clans', 'clan', 'promote', 'skills', 'chronicle', 'estate'] as const;
export type PageId = (typeof PAGE_IDS)[number];

export type Route = { page: PageId; search: string; key: string };

function isPage(x: string): x is PageId {
  return (PAGE_IDS as readonly string[]).includes(x);
}

/** 「后宅」仍是游戏内的功能入口与返回目标，页面实现并入府中舆图：
 *  #/mansion、mansion.html（含旧存档/剧情按钮里的链接）→ 舆图的「全府总览」状态（view=all），保留其余参数。 */
const ALIAS: Record<string, { page: PageId; add: string }> = { mansion: { page: 'schedule', add: 'view=all' } };
function canon(x: string) {
  return ALIAS[x]?.page ?? x;
}
function withAlias(id: string, q: string) {
  const al = ALIAS[id];
  if (!al) return q;
  const sp = new URLSearchParams(q);
  for (const [k, v] of new URLSearchParams(al.add)) if (!sp.has(k)) sp.set(k, v);
  return '?' + sp.toString();
}

/** 'kid.html?id=3' | '#/kid?id=3' | 'kid' → '#/kid?id=3'；无法识别的返回 null */
export function toHash(url: string): string | null {
  const u = url.trim();
  let m = /^#\/([a-z]+)(\?[^#]*)?/.exec(u);
  let frag = '';
  if (!m) {
    m = /^(?:\.?\/)?([a-z]+)(?:\.html)?(\?[^#]*)?(?:#(.*))?$/.exec(u);
    frag = m?.[3] ? encodeURIComponent(m[3]) : '';
  }
  const pg = m ? canon(m[1]) : '';
  if (!m || !isPage(pg)) return null;
  let q = m[2] && m[2] !== '?' ? m[2] : '';
  // 原 "home.html#ai" 之类的页内锚点转为参数，避免与哈希路由冲突
  if (frag) q += (q ? '&' : '?') + frag;
  return '#/' + pg + withAlias(m[1], q);
}

function parse(hash: string): Route {
  const m = /^#\/([a-z]+)(\?[^#]*)?/.exec(hash);
  const id = m ? canon(m[1]) : '';
  const page = isPage(id) ? id : 'home';
  const search = m ? withAlias(m[1], m[2] && m[2] !== '?' ? m[2] : '') : '';
  return { page, search, key: page + search };
}

let current = parse(location.hash);
// 无法识别的地址统一归到封面，避免地址栏与实际页面不一致
function normalizeHash() {
  if (!location.hash || location.hash === '#') return;
  const h = toHash(location.hash);
  // 无法识别 → 封面；旧路由（如 #/mansion）→ 规范地址，保证返回/恢复上下文一致
  if (h === null) history.replaceState(null, '', '#/home');
  else if (h !== location.hash) history.replaceState(null, '', h);
}
normalizeHash();
let previous = '';
let nonce = 0;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

window.addEventListener('hashchange', () => {
  normalizeHash();
  const next = parse(location.hash);
  previous = current.key;
  // replaceUrl 只改地址栏不更新 current；若新地址与旧 key 相同，强制重新挂载，保证跳转生效
  if (next.key === current.key) nonce++;
  current = next;
  emit();
});

export function currentSearch() {
  return parse(location.hash).search;
}

export function referrer() {
  return previous;
}

export function navigate(url: string, replace = false): boolean {
  const h = toHash(url);
  if (!h) return false;
  const target = parse(h).page;
  // 弹窗内回舆图/封面：关闭弹窗，由外层跳转
  if (EMBED && (target === 'schedule' || target === 'home')) {
    exitEmbed(h);
    return true;
  }
  // 舆图为主界面：去往其余局内页一律以弹窗打开
  if (!EMBED && current.page === 'schedule' && POPUP_TITLE[target]) {
    openPopup(h, POPUP_TITLE[target]);
    return true;
  }
  if (h === location.hash || (h === '#/home' && !location.hash)) {
    reload();
    return true;
  }
  // 弹窗内不留历史记录，避免浏览器「返回」退到空路由而黑屏
  if (replace || EMBED) location.replace(h);
  else location.hash = h.slice(1);
  return true;
}

/** 原 history.replaceState：只改地址栏，不重新挂载页面 */
export function replaceUrl(url: string) {
  const h = toHash(url);
  if (h) history.replaceState(null, '', h);
}

/** 原 location.reload()：以存档重新挂载当前页面 */
export function reload() {
  nonce++;
  current = { ...parse(location.hash) };
  emit();
}

function subscribe(f: () => void) {
  subs.add(f);
  return () => subs.delete(f);
}

let snap = { route: current, nonce };
export function useRoute() {
  return useSyncExternalStore(subscribe, () => {
    if (snap.route !== current || snap.nonce !== nonce) snap = { route: current, nonce };
    return snap;
  });
}

/** 全局拦截站内链接：原页面与控制器生成的 <a href="xxx.html"> 都走路由 */
export function installLinkInterceptor() {
  document.addEventListener(
    'click',
    (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (!a || a.getAttribute('target') === '_blank') return;
      const href = a.getAttribute('href') || '';
      if (href.startsWith('#') && !href.startsWith('#/')) {
        // 页内锚点（如位份册礼制注）：滚动而不改路由
        e.preventDefault();
        document.getElementById(href.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (navigate(href)) e.preventDefault();
    },
    true,
  );
}
