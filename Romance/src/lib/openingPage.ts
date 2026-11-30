/* 自定义开场页：作者（或样式工作室 AI）写的完整 HTML，在沙箱 iframe 里全屏运行。
 * 引擎把编辑器开场白数据经 postMessage 注入（writing=false、ready=true）；AI 开局剧情不在此页生成。
 * 模板按钮调用 window.startGame()（或 parent.postMessage("start"|"retry"|{type}））进入游戏。 */
export type OpeningPageData = {
  kicker: string; title: string; subtitle: string;
  name: string; location: string; time: string;
  paragraphs: string[]; // 编辑器开场白段落（已替换占位）
  html: string; // 作者 HTML（已去脚本）；非空时替代 paragraphs
  writing: boolean; ready: boolean; failed: boolean; stage: string;
  waiting: string; cta: string; image: string; video: string;
};

/**
 * 功能注释：识别开场 iframe → 宿主的进局信号。
 * 兼容字符串 "start" 与常见对象形态，避免作者页只 post {type:'start'} 时宿主无响应、一直停在开场。
 */
export function isOpeningStartMessage(data: unknown): boolean {
  if (data === "start") return true;
  if (!data || typeof data !== "object") return false;
  const o = data as Record<string, unknown>;
  const kind = o.type ?? o.action ?? o.cmd ?? o.event;
  return kind === "start" || kind === "startGame" || kind === "enter";
}

/** 功能注释：识别重试序章信号（与 start 同口径） */
export function isOpeningRetryMessage(data: unknown): boolean {
  if (data === "retry") return true;
  if (!data || typeof data !== "object") return false;
  const o = data as Record<string, unknown>;
  const kind = o.type ?? o.action ?? o.cmd ?? o.event;
  return kind === "retry" || kind === "retryOpening";
}

/* 注入在模板最前面的桥：收消息 → window.OPENING + "opening" 事件；startGame()/retryOpening() 便捷调用。
 * 功能注释：同时发字符串与 {type}，并尽量打到 parent；触屏用 click+touchend 都可调 startGame。 */
const BRIDGE = `<script>(function(){window.OPENING=null;window.addEventListener("message",function(e){var m=e.data;if(!m||m.type!=="opening")return;window.OPENING=m.data;try{window.dispatchEvent(new CustomEvent("opening",{detail:m.data}))}catch(_){}});function ping(kind){try{parent.postMessage(kind,"*")}catch(_){}try{parent.postMessage({type:kind},"*")}catch(_){}}window.startGame=function(){ping("start")};window.retryOpening=function(){ping("retry")};})();</script>`;
export function openingSrcDoc(page: string): string {
  const i = page.search(/<head[^>]*>/i);
  if (i >= 0) { const end = page.indexOf(">", i) + 1; return page.slice(0, end) + BRIDGE + page.slice(end); }
  return BRIDGE + page;
}
export const postOpening = (w: Window | null | undefined, data: OpeningPageData) => w?.postMessage({ type: "opening", data }, "*");

/** 与 extractHtml 一致：过短 / 仅残缺头标签的 page 不能当自定义开场页 */
const OPENING_PAGE_MIN_CHARS = 120;

/**
 * 功能注释：发布包里偶发截断的 opening.page（如只剩 `<html…><head>`）。
 * 判为不可用后开幕应回退内置段落，避免黑屏只剩「开始 ›」。
 */
export function isUsableOpeningPage(page: unknown): page is string {
  if (typeof page !== "string") return false;
  const doc = page.trim();
  if (doc.length <= OPENING_PAGE_MIN_CHARS) return false;
  if (!/<(html|body|div|style|!doctype)/i.test(doc)) return false;
  // 功能注释：有文档外壳却几乎无正文时视为截断稿（大正华族事故样例）
  if (/^<!doctype\s+html|^<html[\s>]/i.test(doc) && !/<\/(?:body|html)>/i.test(doc) && !/<body[\s>]/i.test(doc)) {
    return false;
  }
  return true;
}

/** 从 AI 回复里取出 HTML（```html 代码块，或整段就是文档；被截断时取到结尾） */
export function extractHtml(raw: string): string | null {
  const fenced = /```(?:html)?\s*\n([\s\S]*?)(?:```|$)/i.exec(raw)?.[1]?.trim();
  const doc = fenced && /<(html|body|div|style|!doctype)/i.test(fenced) ? fenced : /<!doctype html|<html[\s>]/i.test(raw) ? raw.slice(raw.search(/<!doctype html|<html[\s>]/i)).replace(/```[\s\S]*$/, "").trim() : null;
  return doc && isUsableOpeningPage(doc) ? doc : null;
}

export const SAMPLE_OPENING: OpeningPageData = {
  kicker: "Prologue · 序章", title: "序章", subtitle: "",
  name: "林知夏", location: "天光公寓", time: "第 1 周 · 2005.01.03 周一",
  paragraphs: [
    "林知夏出生在南方一座多雨的小城，父亲是中学语文老师，母亲在街口开一间裁缝铺。",
    "她从小就爱对着裁缝铺的穿衣镜念台词，母亲总笑她：「镜子里的人又不会给你鼓掌。」",
    "可当她真的拿着录取通知书说要去北京学表演时，父亲沉默了一整晚，第二天只说了一句：「这行太苦，你别后悔。」",
    "此刻她站在天光公寓的窗前，兜里揣着五千块，楼下的城市刚刚亮灯。",
  ],
  html: "", writing: false, ready: true, failed: false, stage: "",
  waiting: "灯亮了。", cta: "走上台去", image: "", video: "",
};
