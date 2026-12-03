import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconPin,
  IconScroll,
  IconSpark,
} from "../lib/icons"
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
  Icon: typeof IconPin
}
const STEPS: Step[] = [
  {
    id: "map",
    title: "外出与迁徙",
    text: "点击「外出」打开地图，选择目标地点即可前往。迁徙会消耗行动点；若仅查看地图、暂不离开，可点「返回此地」回到当前场景。",
    Icon: IconPin,
  },
  {
    id: "loc",
    title: "当前地点",
    text: "此处显示你所在的地点与开放状态。点击地点条可展开场景描述，再次点击即可收起。",
    Icon: IconPin,
  },
  {
    id: "spots",
    title: "场景互动",
    text: "场景中的光点均可点击：珊瑚色多为探索，带标记的为剧情事件，其余为活动或物件。光点较多时，可左右滑动查看。",
    Icon: IconSpark,
  },
  {
    id: "story",
    title: "推进剧情",
    text: "剧情将在此处逐段呈现，人物对话以气泡显示。读完后可选择推荐行动，或在下方输入框自行写下行动与台词，点击发送后故事将据此继续。",
    Icon: IconScroll,
  },
  {
    id: "ap",
    title: "行动点",
    text: "外出迁徙与部分事件会消耗行动点，剩余数量可在顶栏查看。行动点不足时，将无法进行需要消耗的操作。",
    Icon: IconClock,
  },
  {
    id: "advance",
    title: "推进时间",
    text: "通过底部「日程」安排计划，即可推进一天或结束本周。时间推进后，行动点将在新的一天恢复，世界状态也会随之更新。",
    Icon: IconCalendar,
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
  const cardW = Math.min(340, vw - 20)
  const cardH = 220
  const below = !hole || vh - (hole.top + hole.height) > cardH + 20
  const cardLeft = hole
    ? Math.max(
        10,
        Math.min(vw - cardW - 10, hole.left + hole.width / 2 - cardW / 2),
      )
    : (vw - cardW) / 2
  const cardPos = !hole
    ? { top: Math.max(20, vh / 2 - cardH / 2) }
    : below
      ? { top: Math.min(vh - cardH - 12, hole.top + hole.height + 12) }
      : { bottom: Math.max(12, vh - hole.top + 12) }
  const caretSide = hole ? (below ? "top" : "bottom") : null
  const caretLeft = hole
    ? Math.max(
        22,
        Math.min(
          cardW - 22,
          hole.left + hole.width / 2 - cardLeft,
        ),
      )
    : cardW / 2
  const StepIcon = step.Icon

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
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-2xl ring-2 ring-[color:var(--coral)] transition-all duration-300 ease-out"
            style={{
              ...hole,
              /* 功能注释：珊瑚描边挖洞，避免白光晕冲淡顶栏时间/信号 */
              boxShadow:
                "0 0 0 9999px rgba(24,16,44,0.58), 0 0 0 1px color-mix(in srgb, var(--coral) 55%, white)",
            }}
          />
          <div
            aria-hidden
            className="tour-spotlight-glow pointer-events-none absolute rounded-2xl ring-2 ring-coral/40 transition-all duration-300 ease-out"
            style={{
              top: hole.top - 3,
              left: hole.left - 3,
              width: hole.width + 6,
              height: hole.height + 6,
            }}
          />
        </>
      ) : (
        <div
          aria-hidden
          className="absolute inset-0 bg-[rgba(24,16,44,0.58)]"
        />
      )}
      <div
        className="tour-card-in absolute overflow-visible"
        style={{ left: cardLeft, width: cardW, ...cardPos }}
      >
        {caretSide === "top" && (
          <span
            aria-hidden
            className="absolute -top-1.5 z-10 h-3 w-3 -translate-x-1/2 rotate-45 border-l border-t border-white/70 bg-paper"
            style={{ left: caretLeft }}
          />
        )}
        {caretSide === "bottom" && (
          <span
            aria-hidden
            className="absolute -bottom-1.5 z-10 h-3 w-3 -translate-x-1/2 rotate-45 border-b border-r border-white/70 bg-paper"
            style={{ left: caretLeft }}
          />
        )}

        <div className="relative overflow-hidden rounded-[1.15rem] border border-white/75 bg-paper shadow-[0_18px_44px_-12px_rgba(40,20,60,0.5)] ring-1 ring-coral/10">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-coral/[0.1] via-jade/[0.03] to-transparent"
          />
          <div
            aria-hidden
            className="pointer-events-none absolute -right-8 -top-10 h-24 w-24 rounded-full bg-coral/[0.1] blur-2xl"
          />

          <div className="relative px-3.5 pb-0 pt-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-coral/20 bg-coral/[0.1] px-2 py-0.5 text-[10px] font-bold tracking-[0.12em] text-coral">
                <span className="size-1 rounded-full bg-coral" />
                玩法引导
              </span>
              <span className="font-serif text-[11.5px] font-black tabular-nums text-ink-soft">
                <span className="text-coral">{i + 1}</span>
                <span className="mx-0.5 font-semibold text-ink-soft/40">/</span>
                <span className="font-semibold text-ink-soft/55">{list.length}</span>
              </span>
              <span className="ml-0.5 flex flex-1 gap-1" aria-hidden>
                {list.map((_, n) => (
                  <span
                    key={n}
                    className={`h-1 flex-1 rounded-full transition-all duration-300 ${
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
          </div>

          <div key={step.id} className="tour-step-in relative px-3.5 pb-3.5 pt-2.5">
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-xl border border-coral/20 bg-gradient-to-br from-coral/15 to-jade/10 text-coral">
                <StepIcon width={14} height={14} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-[15px] font-bold leading-snug tracking-[0.01em] text-ink">
                  {step.title}
                </p>
                <p className="mt-1 text-[12.5px] leading-[1.65] text-ink/82">
                  {step.text}
                </p>
              </div>
            </div>

            <div className="mt-3 flex items-center gap-1.5">
              <button
                type="button"
                onClick={finish}
                className="rounded-full border border-line/70 bg-paper-2/50 px-2.5 py-1 text-[11.5px] font-medium text-ink-soft transition hover:border-ink/25 hover:bg-paper-2 hover:text-ink"
              >
                稍后再看
              </button>
              <span className="flex-1" />
              {i > 0 && (
                <button
                  type="button"
                  onClick={() => setI(i - 1)}
                  className="inline-flex items-center gap-0.5 rounded-full border border-line/90 bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink transition hover:border-ink/30 hover:bg-paper-2"
                >
                  <IconChevronLeft width={13} height={13} />
                  上一步
                </button>
              )}
              <button
                ref={nextBtn}
                type="button"
                onClick={() => (last ? finish() : setI(i + 1))}
                className="inline-flex items-center gap-0.5 rounded-full bg-gradient-to-br from-[var(--coral)] to-[var(--jade)] py-1 pl-3.5 pr-2.5 text-[12px] font-bold text-white shadow-[0_8px_18px_-10px_var(--coral)] transition hover:brightness-105 active:scale-[0.98]"
              >
                {last ? "开始游玩" : "下一步"}
                {!last && <IconChevronRight width={13} height={13} />}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    romancePortalRoot()!,
  )
}
