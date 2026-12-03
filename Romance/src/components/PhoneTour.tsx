import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { romancePortalRoot } from "../lib/romancePortalRoot";
import { loadGlobal, saveGlobal } from "../lib/saveScope";

/**
 * 功能注释：手机 Tab 新手引导。
 * - 主屏：点应用、应用商店、底部 Dock
 * - 进应用后：右上角刷新、底部 Home 条回主屏
 * 目标用 data-tour；各自看完或跳过后不再自动出现；可派发 star:phone-tour 重看。
 */

const HOME_KEY = "star.tour.phone.home.v1";
const APP_KEY = "star.tour.phone.app.v1";

interface Step {
  id: string;
  title: string;
  text: string;
}

const HOME_STEPS: Step[] = [
  {
    id: "phone-home",
    title: "主屏幕",
    text: "这里是局内小手机。点图标就能打开应用；绿信、信息、冲浪等会跟着当前剧情更新。长按图标可以整理桌面或卸载。",
  },
  {
    id: "phone-appstore",
    title: "应用商店",
    text: "想装更多应用或小组件，点「应用商店」。「今天」里还能进 kkapp 工坊，用对话做自己的小手机应用。",
  },
  {
    id: "phone-dock",
    title: "底部常用",
    text: "最下面一排是常用应用，打开更快。装好的应用也会出现在上方主屏网格里。",
  },
];

const APP_STEPS: Step[] = [
  {
    id: "phone-sync",
    title: "刷新应用",
    text: "打开绿信、冲浪、信息等应用后，左上角时间旁会出现圆形刷新。点一下，就会按当前剧情重新生成消息、动态等内容。",
  },
  {
    id: "phone-home-bar",
    title: "回到主屏",
    text: "点或上滑底部细条，就能回到主屏幕，再去打开别的应用。",
  },
];

const pick = (id: string) => {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-tour="${id}"]`)) {
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) continue;
    const x = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2));
    const y = Math.min(window.innerHeight - 1, Math.max(0, r.top + Math.min(r.height / 2, 20)));
    const hit = document.elementFromPoint(x, y);
    if (hit && (el === hit || el.contains(hit))) return el;
  }
  return null;
};

type Phase = "home" | "app";

export default function PhoneTour({ active }: { active: boolean }) {
  const [phase, setPhase] = useState<Phase | null>(null);
  const [list, setList] = useState<Step[] | null>(null);
  const [i, setI] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const nextBtn = useRef<HTMLButtonElement>(null);
  const els = useRef(new Map<string, HTMLElement>());

  const finish = useCallback((which: Phase) => {
    saveGlobal(which === "home" ? HOME_KEY : APP_KEY, true);
    setList(null);
    setRect(null);
    setPhase(null);
  }, []);

  const start = useCallback((which: Phase, force = false) => {
    const key = which === "home" ? HOME_KEY : APP_KEY;
    if (!force && loadGlobal(key, false)) return false;
    const steps = which === "home" ? HOME_STEPS : APP_STEPS;
    els.current.clear();
    for (const s of steps) {
      const el = pick(s.id);
      if (el) els.current.set(s.id, el);
    }
    const avail = steps.filter((s) => els.current.has(s.id));
    // 功能注释：主屏至少要有「主屏幕」；进应用至少有 Home 条或刷新之一
    if (which === "home" && !els.current.has("phone-home")) return false;
    if (which === "app" && !avail.length) return false;
    if (!avail.length) return false;
    setPhase(which);
    setI(0);
    setList(avail);
    return true;
  }, []);

  // 首次进手机 Tab → 主屏引导
  useEffect(() => {
    if (!active || loadGlobal(HOME_KEY, false)) return;
    let n = 0;
    const t = window.setInterval(() => {
      if (start("home") || ++n > 14) window.clearInterval(t);
    }, 700);
    return () => window.clearInterval(t);
  }, [active, start]);

  // 主屏引导结束后：第一次进应用（Phone 派发 star:phone-app-opened）→ 应用内引导
  useEffect(() => {
    if (!active) return;
    const tryApp = () => {
      if (!loadGlobal(HOME_KEY, false) || loadGlobal(APP_KEY, false) || list) return;
      // 功能注释：等应用壳与刷新键挂上再开讲
      window.setTimeout(() => start("app"), 450);
    };
    window.addEventListener("star:phone-app-opened", tryApp);
    return () => window.removeEventListener("star:phone-app-opened", tryApp);
  }, [active, list, start]);

  useEffect(() => {
    const h = () => {
      const onApp = !!pick("phone-home-bar") || !!pick("phone-sync");
      start(onApp ? "app" : "home", true);
    };
    window.addEventListener("star:phone-tour", h);
    return () => window.removeEventListener("star:phone-tour", h);
  }, [start]);

  const step = list?.[i];
  const measure = useCallback(() => {
    if (!step) return;
    const el = els.current.get(step.id);
    const r = el?.isConnected ? el.getBoundingClientRect() : null;
    setRect(r && r.width > 0 ? r : null);
  }, [step]);

  useLayoutEffect(() => {
    if (!step) return;
    els.current.get(step.id)?.scrollIntoView({ block: "nearest", inline: "nearest" });
    measure();
    nextBtn.current?.focus();
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    const t = window.setInterval(measure, 400);
    return () => {
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
      window.clearInterval(t);
    };
  }, [step, measure]);

  useEffect(() => {
    if (!list || !phase) return;
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish(phase);
      else if (e.key === "ArrowRight") setI((v) => Math.min(list.length - 1, v + 1));
      else if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [list, phase, finish]);

  if (!list || !step || !phase) return null;
  const last = i === list.length - 1;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const pad = 6;
  const hole = rect && {
    top: rect.top - pad,
    left: rect.left - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
  };
  const cardW = Math.min(320, vw - 24);
  const below = !hole || vh - (hole.top + hole.height) > 200;
  const cardLeft = hole
    ? Math.max(12, Math.min(vw - cardW - 12, hole.left + hole.width / 2 - cardW / 2))
    : (vw - cardW) / 2;
  const cardPos = !hole
    ? { top: vh / 2 - 90 }
    : below
      ? { top: Math.min(vh - 190, hole.top + hole.height + 12) }
      : { bottom: Math.max(12, vh - hole.top + 12) };

  return createPortal(
    <div className="fixed inset-0 z-[90]" role="dialog" aria-modal="true" aria-label="手机新手引导">
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-[color:var(--coral)] transition-all duration-300 ease-out"
          style={{
            ...hole,
            boxShadow: "0 0 0 9999px rgba(24,16,44,0.66), 0 0 0 1px color-mix(in srgb, var(--coral) 55%, white)",
          }}
        />
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(24,16,44,0.66)]" />
      )}
      <div
        className="absolute animate-pop rounded-2xl border border-white/60 bg-paper p-4 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
        style={{ left: cardLeft, width: cardW, ...cardPos }}
      >
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-full border border-coral/20 bg-coral/[0.1] px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-coral">
            {phase === "home" ? "手机引导" : "应用引导"}
          </span>
          <span className="text-[11px] tabular-nums text-ink-soft">
            <span className="font-bold text-coral">{i + 1}</span>
            <span className="mx-0.5 text-ink-soft/40">/</span>
            {list.length}
          </span>
        </div>
        <p className="text-[15px] font-bold text-ink">{step.title}</p>
        <p className="mt-1.5 text-[13px] leading-relaxed text-ink/80">{step.text}</p>
        <div className="mt-3.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => finish(phase)}
            className="rounded-full px-2 py-1 text-[12px] text-ink-soft transition hover:text-ink"
          >
            跳过
          </button>
          <span className="flex-1" />
          {i > 0 && (
            <button
              type="button"
              onClick={() => setI((v) => Math.max(0, v - 1))}
              className="rounded-full px-3 py-1.5 text-[12.5px] font-semibold text-ink-soft transition hover:text-ink"
            >
              上一步
            </button>
          )}
          <button
            ref={nextBtn}
            type="button"
            onClick={() => {
              if (last) finish(phase);
              else setI((v) => Math.min(list.length - 1, v + 1));
            }}
            className="rounded-full bg-gradient-to-br from-[var(--coral)] to-[var(--jade)] px-4 py-1.5 text-[12.5px] font-bold text-white shadow-[0_6px_16px_-8px_var(--coral)] transition hover:brightness-105"
          >
            {last ? "知道了" : "下一步"}
          </button>
        </div>
      </div>
    </div>,
    romancePortalRoot()!,
  );
}
