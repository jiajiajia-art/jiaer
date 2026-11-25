import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import { romancePortalRoot } from "../lib/romancePortalRoot"
import { loadGlobal, saveGlobal } from "../lib/saveScope"

/* 首次游玩引导：依次高亮世界页上的关键位置，每处讲清「能做什么、怎么点」。
 * 目标元素用 data-tour 标记；当前界面上看不到的步骤自动跳过。
 * 看完或跳过后不再自动出现；游戏设置中的「玩法引导」可随时重看。 */

const KEY = "star.tour.world.v1"
interface Step {
  id: string
  title: string
  /** 功能注释：说明文字，语气稳妥、不过于口语 */
  text: string
}
const STEPS: Step[] = [
  {
    id: "map",
    title: "外出与迁徙",
    text: "点击「外出」打开地图，选择目标地点即可前往。迁徙会消耗行动点；若仅查看地图、暂不离开，可点「返回此地」回到当前场景。",
  },
  {
    id: "loc",
    title: "当前地点",
    text: "此处显示你所在的地点与开放状态。点击地点条可展开场景描述，再次点击即可收起。",
  },
  {
    id: "spots",
    title: "场景互动",
    text: "场景中的光点均可点击：珊瑚色多为探索，带标记的为剧情事件，其余为活动或物件。光点较多时，可左右滑动查看。",
  },
  {
    id: "story",
    title: "推进剧情",
    text: "剧情将在此处逐段呈现，人物对话以气泡显示。读完后可选择推荐行动，或在下方输入框自行写下行动与台词，点击发送后故事将据此继续。",
  },
  {
    id: "ap",
    title: "行动点",
    text: "外出迁徙与部分事件会消耗行动点，剩余数量可在顶栏查看。行动点不足时，将无法进行需要消耗的操作。",
  },
  {
    id: "advance",
    title: "推进时间",
    text: "通过底部「日程」安排计划，即可推进一天或结束本周。时间推进后，行动点将在新的一天恢复，世界状态也会随之更新。",
  },
]

/** 同名标记可能有多处（横屏外壳盖在竖屏外壳之上）：取尺寸非零、且确实露在最上层的那一个 */
const pick = (id: string) => {
  for (const el of document.querySelectorAll<HTMLElement>(
    `[data-tour="${id}"]`,
  )) {
    const r = el.getBoundingClientRect()
    if (r.width <= 0 || r.height <= 0) continue
    const x = Math.min(window.innerWidth - 1, Math.max(0, r.left + r.width / 2))
    const y = Math.min(
      window.innerHeight - 1,
      Math.max(0, r.top + Math.min(r.height / 2, 20)),
    )
    const hit = document.elementFromPoint(x, y)
    if (hit && (el === hit || el.contains(hit))) return el
  }
  return null
}

export default function GameTour({ active }: { active: boolean }) {
  const [list, setList] = useState<Step[] | null>(null)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)
  const els = useRef(new Map<string, HTMLElement>()) // 开始时选定的目标元素（遮罩出现后就无法再做「最上层」判断）

  const start = useCallback(() => {
    els.current.clear()
    for (const s of STEPS) {
      const el = pick(s.id)
      if (el) els.current.set(s.id, el)
    }
    const avail = STEPS.filter((s) => els.current.has(s.id))
    if (avail.length < 2) return false
    setI(0)
    setList(avail)
    return true
  }, [])
  const finish = useCallback(() => {
    saveGlobal(KEY, true)
    setList(null)
    setRect(null)
  }, [])

  // 首次进入世界页：等界面稳定后自动开始；当下没有可讲的位置就稍后再试
  useEffect(() => {
    if (!active || loadGlobal(KEY, false)) return
    let n = 0
    const t = window.setInterval(() => {
      if (start() || ++n > 10) window.clearInterval(t)
    }, 900)
    return () => window.clearInterval(t)
  }, [active, start])
  useEffect(() => {
    const h = () => {
      start()
    }
    window.addEventListener("star:tour", h)
    return () => window.removeEventListener("star:tour", h)
  }, [start])

  const step = list?.[i]
  const measure = useCallback(() => {
    if (!step) return
    const el = els.current.get(step.id)
    const r = el?.isConnected ? el.getBoundingClientRect() : null
    setRect(r && r.width > 0 ? r : null)
  }, [step])
  useLayoutEffect(() => {
    if (!step) return
    els.current
      .get(step.id)
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
    measure()
    nextBtn.current?.focus()
    window.addEventListener("resize", measure)
    window.addEventListener("scroll", measure, true)
    const t = window.setInterval(measure, 400) // 跟随动画 / 布局变化
    return () => {
      window.removeEventListener("resize", measure)
      window.removeEventListener("scroll", measure, true)
      window.clearInterval(t)
    }
  }, [step, measure])

  useEffect(() => {
    if (!list) return
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish()
      else if (e.key === "ArrowRight")
        setI((v) => Math.min(list.length - 1, v + 1))
      else if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1))
    }
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [list, finish])

  if (!list || !step) return null
  const last = i === list.length - 1
  const vw = window.innerWidth,
    vh = window.innerHeight
  const pad = 6
  const hole = rect && {
    top: rect.top - pad,
    left: rect.left - pad,
    width: rect.width + pad * 2,
    height: rect.height + pad * 2,
  }
  // 说明卡放在高亮区下方；下方放不下就放上方；横向夹在屏幕内
  const cardW = Math.min(352, vw - 20)
  const below = !hole || vh - (hole.top + hole.height) > 260
  const cardLeft = hole
    ? Math.max(
        10,
        Math.min(vw - cardW - 10, hole.left + hole.width / 2 - cardW / 2),
      )
    : (vw - cardW) / 2
  const cardPos = !hole
    ? { top: vh / 2 - 130 }
    : below
      ? { top: Math.min(vh - 260, hole.top + hole.height + 12) }
      : { bottom: Math.max(12, vh - hole.top + 12) }

  return createPortal(
    <div
      className="fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-label="玩法引导"
    >
      {/* 拦截点击：引导期间不误触底下的按钮 */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole ? (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-2xl ring-2 ring-white/90 transition-all duration-300 ease-out"
          style={{
            ...hole,
            boxShadow:
              "0 0 0 9999px rgba(24,16,44,0.55), 0 0 32px 8px rgba(255,255,255,0.28)",
          }}
        />
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 bg-[rgba(24,16,44,0.55)]"
        />
      )}
      <div
        className="absolute animate-pop overflow-hidden rounded-[1.25rem] border border-white/80 bg-paper shadow-[0_22px_56px_-12px_rgba(40,20,60,0.5)]"
        style={{ left: cardLeft, width: cardW, ...cardPos }}
      >
        <div className="relative overflow-hidden border-b border-coral/10 px-4 pb-3 pt-3.5">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-coral/[0.14] via-paper to-jade/[0.08]"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-6 -top-8 h-24 w-24 rounded-full bg-coral/10 blur-2xl"
          />
          <div className="relative flex items-center gap-2">
            <span className="rounded-full bg-coral/15 px-2.5 py-0.5 text-[10.5px] font-bold tracking-[0.16em] text-coral">
              玩法引导
            </span>
            <span className="font-serif text-[12.5px] font-black tabular-nums text-ink-soft">
              {i + 1}
              <span className="font-semibold text-ink-soft/45"> / {list.length}</span>
            </span>
            <span className="ml-0.5 flex flex-1 gap-1" aria-hidden>
              {list.map((_, n) => (
                <span
                  key={n}
                  className={`h-1.5 flex-1 rounded-full transition ${
                    n < i
                      ? "bg-jade/55"
                      : n === i
                        ? "bg-gradient-to-r from-[var(--coral)] to-[var(--jade)]"
                        : "bg-ink/[0.08]"
                  }`}
                />
              ))}
            </span>
          </div>
          <p className="relative mt-3 text-[17px] font-bold leading-snug tracking-[0.02em] text-ink">
            {step.title}
          </p>
        </div>

        <div className="px-4 pb-4 pt-3.5">
          <p className="text-[13.5px] leading-[1.75] text-ink/88">{step.text}</p>
          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={finish}
              className="rounded-full px-2.5 py-1.5 text-[12px] text-ink-soft transition hover:bg-paper-2 hover:text-ink"
            >
              稍后再看
            </button>
            <span className="flex-1" />
            {i > 0 && (
              <button
                type="button"
                onClick={() => setI(i - 1)}
                className="rounded-full border border-line/90 bg-paper px-3.5 py-1.5 text-[12.5px] font-semibold text-ink transition hover:border-ink/30 hover:bg-paper-2"
              >
                上一步
              </button>
            )}
            <button
              ref={nextBtn}
              type="button"
              onClick={() => (last ? finish() : setI(i + 1))}
              className="rounded-full bg-gradient-to-br from-[var(--coral)] to-[var(--jade)] px-5 py-1.5 text-[12.5px] font-bold text-white shadow-[0_10px_22px_-10px_var(--coral)] transition hover:brightness-105 active:scale-[0.98]"
            >
              {last ? "开始游玩" : "下一步"}
            </button>
          </div>
        </div>
      </div>
    </div>,
    romancePortalRoot()!,
  )
}
