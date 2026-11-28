import core from './core.js?raw';
import life from './life.js?raw';
import routes from './routes.js?raw';
import camp from './camp.js?raw';
import skilltree from './skilltree.js?raw';

/* 原版页面逻辑的运行时。
 * 每个页面的控制器（原 HTML 内联脚本）在独立函数作用域中执行，避免各页同名的
 * S / KEY / render… 互相冲突；顶层声明以 getter 形式暴露到 window，供原有的
 * onclick="fn()" 字符串调用；location / history / 定时器 / 事件监听均被接管，
 * 页面卸载时一并清理。 */

export type LegacyCtx = {
  page: string;
  navigate: (url: string, replace?: boolean) => void;
  replaceUrl: (url: string) => void;
  reload: () => void;
  search: () => string;
  referrer: () => string;
};

const DECL = /^(?:async\s+)?(?:function\*?|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm;
const PARAMS = ['window', 'document', 'location', 'history', 'setTimeout', 'setInterval', 'requestAnimationFrame'];

function topNames(src: string) {
  const out = new Set<string>();
  for (const m of src.matchAll(DECL)) out.add(m[1]);
  return [...out];
}

/** 共用核心中的文字工具，供 React 顶栏/时辰栏使用（与页面同一份实现） */
export const coreText = new Function(...PARAMS, routes + '\n;\n' + core + '\n;return { dateStr: dateStr, meName: meName, yearStr: yearStr };')(
  window,
  document,
  location,
  history,
  setTimeout,
  setInterval,
  requestAnimationFrame,
) as { dateStr: (s: unknown) => string; meName: (s: unknown) => string; yearStr: (y: number) => string };

function isReactNode(n: Node) {
  return Object.keys(n).some((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactContainer$'));
}

/* 剧本以「宋氏」「桃叶」「阿蛮」为原型称呼书写；按本局存档里的真实人物替换（人物 id 不变，逻辑不受影响）。
 * 「桃叶渡」「《桃叶歌》」与位份册礼注里王献之之妾桃叶是地名、典故，不替换。 */
function castMap(): [RegExp, string][] {
  try {
    const s = JSON.parse(localStorage.getItem('wuyi_jin_save_v1') || 'null');
    const get = (id: string) => (s?.people || []).find((p: { id: string }) => p.id === id);
    const out: [RegExp, string][] = [];
    const so = get('song'), ta = get('tao'), ma = get('man');
    if (so && so.name !== '宋碧玉') out.push([/宋碧玉/g, so.name]);
    if (so && so.call !== '宋氏') out.push([/宋氏/g, so.call]);
    if (ta && ta.call !== '桃叶') out.push([/(?<!之妾)桃叶(?![渡歌》])/g, ta.call]);
    if (ma && ma.call !== '阿蛮') out.push([/阿蛮/g, ma.call]);
    return out;
  } catch {
    return [];
  }
}

export function runLegacyPage(controller: string, ctx: LegacyCtx, opts: { withCore: boolean }) {
  const timers = new Set<number>();
  const intervals = new Set<number>();
  const listeners: [EventTarget, string, EventListenerOrEventListenerObject, unknown][] = [];
  const restore: [string, PropertyDescriptor | undefined][] = [];

  const addFor = (t: EventTarget) => (type: string, fn: EventListenerOrEventListenerObject, o?: unknown) => {
    listeners.push([t, type, fn, o]);
    t.addEventListener(type, fn, o as AddEventListenerOptions);
  };
  const call = (fn: TimerHandler, a: unknown[]) => (typeof fn === 'function' ? fn(...a) : new Function(fn)());
  const sT = (fn: TimerHandler, ms?: number, ...a: unknown[]) => {
    const id = window.setTimeout(() => {
      timers.delete(id);
      call(fn, a);
    }, ms);
    timers.add(id);
    return id;
  };
  const sI = (fn: TimerHandler, ms?: number, ...a: unknown[]) => {
    const id = window.setInterval(() => call(fn, a), ms);
    intervals.add(id);
    return id;
  };
  const loc = {
    get href() {
      return location.href;
    },
    set href(u: string) {
      ctx.navigate(u);
    },
    get search() {
      return ctx.search();
    },
    get pathname() {
      return '/' + ctx.page + '.html';
    },
    get hash() {
      return '';
    },
    get origin() {
      return location.origin;
    },
    assign: (u: string) => ctx.navigate(u),
    replace: (u: string) => ctx.navigate(u, true),
    reload: () => ctx.reload(),
    toString: () => location.href,
  };
  const hist = {
    get length() {
      return history.length;
    },
    get state() {
      return null;
    },
    back: () => history.back(),
    forward: () => history.forward(),
    go: (n: number) => history.go(n),
    replaceState: (_s: unknown, _t: string, url?: string) => url && ctx.replaceUrl(String(url)),
    pushState: (_s: unknown, _t: string, url?: string) => url && ctx.replaceUrl(String(url)),
  };
  const proxyOf = <T extends object>(target: T, extra: Record<string, unknown>) =>
    new Proxy(target, {
      get(t, p) {
        if (typeof p === 'string' && p in extra) return extra[p];
        const v = Reflect.get(t, p, t);
        return typeof v === 'function' && typeof p === 'string' && !/^[A-Z]/.test(p) ? v.bind(t) : v;
      },
      set(t, p, v) {
        return Reflect.set(t, p, v, t);
      },
    });
  const win = proxyOf(window, { location: loc, history: hist, addEventListener: addFor(window), setTimeout: sT, setInterval: sI });
  const doc = proxyOf(document, {
    location: loc,
    addEventListener: addFor(document),
    get referrer() {
      return ctx.referrer() ? location.href : '';
    },
  });
  const args = [win, doc, loc, hist, sT, sI, requestAnimationFrame.bind(window)];

  const cast = ctx.page === 'home' ? [] : castMap();
  const run = (raw: string, label: string, exportNames: boolean) => {
    let src = raw;
    for (const [re, to] of cast) src = src.replace(re, to);
    const names = exportNames ? topNames(src) : [];
    const body = src + '\n;return {' + names.map((n) => `get ${n}(){return ${n}}`).join(',') + '};';
    let api: Record<string, unknown> = {};
    try {
      api = new Function(...PARAMS, body)(...args);
    } catch (err) {
      console.error(`[legacy:${label}]`, err);
    }
    for (const n of names) {
      const d = Object.getOwnPropertyDescriptor(window, n);
      if (d && !d.configurable) continue;
      restore.push([n, d]);
      Object.defineProperty(window, n, { configurable: true, get: () => api[n], set: () => {} });
    }
  };

  run(routes + '\n;\n' + (opts.withCore ? core + '\n;\n' + skilltree + '\n;\n' : '') + controller, ctx.page, true);
  // 人生之幕（志向、岁终议事、传家结局）：原各页末尾加载的共享层
  run(life, 'life', false);
  // 线路之幕（阶段目标、线路结局、重新开局）
  if (opts.withCore) run(routes + '\n;\n' + core + '\n;\n' + camp, 'camp', false);

  return () => {
    timers.forEach((id) => clearTimeout(id));
    intervals.forEach((id) => clearInterval(id));
    listeners.forEach(([t, type, fn, o]) => t.removeEventListener(type, fn, o as EventListenerOptions));
    for (const [n, d] of restore.reverse()) {
      if (d) Object.defineProperty(window, n, d);
      else delete (window as unknown as Record<string, unknown>)[n];
    }
    // 控制器动态插入到舞台/页面上的浮层（如人生之幕的弹层、提示）随页面移除
    for (const host of [document.getElementById('stage'), document.body]) {
      if (!host) continue;
      [...host.children].forEach((c) => {
        if (!isReactNode(c) && c.tagName !== 'SCRIPT') c.remove();
      });
    }
  };
}

/* 静态骨架上的内联事件：保留原写法 onclick="fn()"，在全局（即页面控制器暴露的函数）中执行 */
const compiled = new Map<string, (this: Element, event: Event) => unknown>();
function fnOf(code: string) {
  let f = compiled.get(code);
  if (!f) {
    f = new Function('event', code) as (this: Element, event: Event) => unknown;
    compiled.set(code, f);
  }
  return f;
}
export function legacy(code: string) {
  return (e: { currentTarget: Element; nativeEvent: Event }) => {
    fnOf(code).call(e.currentTarget, e.nativeEvent);
  };
}
export function legacySubmit(code: string) {
  return (e: { currentTarget: Element; nativeEvent: Event; preventDefault: () => void }) => {
    if (fnOf(code).call(e.currentTarget, e.nativeEvent) === false) e.preventDefault();
  };
}
export function hideBroken(e: { currentTarget: HTMLElement }) {
  e.currentTarget.style.display = 'none';
}
