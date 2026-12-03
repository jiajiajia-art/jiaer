import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { createPortal } from "react-dom"
import {
  arrow,
  autoUpdate,
  flip,
  offset,
  shift,
  size,
  useFloating,
  type Placement,
} from "@floating-ui/react-dom"
import {
  IconCalendar,
  IconChevronLeft,
  IconChevronRight,
  IconClock,
  IconClose,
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

/** 功能注释：目标元素重渲染后会脱离文档，这时按同名标记重新取一次 */
const resolve = (map: Map<string, HTMLElement>, id: string) => {
  const cached = map.get(id)
  if (cached?.isConnected) return cached
  const el = pick(id) ?? document.querySelector<HTMLElement>(`[data-tour="${id}"]`)
  if (el) map.set(id, el)
  return el
}

const PAD = 6
const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches

/** 箭头所在边：卡片在目标下方时箭头朝上（贴卡片顶边），反之亦然 */
const ARROW_SIDE: Record<string, "top" | "bottom" | "left" | "right"> = {
  top: "bottom",
  bottom: "top",
  left: "right",
  right: "left",
}

export default function GameTour({ active }: { active: boolean }) {
  const [list, setList] = useState<Step[] | null>(null)
  const [i, setI] = useState(0)
  const [rect, setRect] = useState<DOMRect | null>(null)
  const nextBtn = useRef<HTMLButtonElement>(null)
  const arrowRef = useRef<HTMLSpanElement>(null)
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
  const target = step ? resolve(els.current, step.id) : null

  // 功能注释：Floating UI 负责说明卡定位——放不下自动翻面、贴边自动内收、箭头始终对准目标中心
  const { refs, floatingStyles, placement, middlewareData, isPositioned } =
    useFloating<HTMLElement>({
      strategy: "fixed",
      placement: "bottom",
      elements: { reference: target },
      middleware: [
        offset(PAD + 10),
        flip({ fallbackPlacements: ["top", "left", "right"], padding: 12 }),
        shift({ padding: 12 }),
        size({
          padding: 12,
          apply({ availableWidth, elements }) {
            elements.floating.style.maxWidth = `${Math.min(296, availableWidth)}px`
          },
        }),
        arrow({ element: arrowRef, padding: 18 }),
      ],
      // 功能注释：滚动 / 缩放 / 目标尺寸变化时同步刷新卡片与聚光框，取代原先每 400ms 轮询
      whileElementsMounted: (reference, floating, update) =>
        autoUpdate(reference, floating, () => {
          update()
          const r = reference.getBoundingClientRect()
          setRect(r.width > 0 && r.height > 0 ? r : null)
        }),
    })

  useLayoutEffect(() => {
    if (!step) return
    if (target) {
      target.scrollIntoView({
        block: "nearest",
        inline: "nearest",
        behavior: prefersReducedMotion() ? "auto" : "smooth",
      })
      const r = target.getBoundingClientRect()
      setRect(r.width > 0 ? r : null)
    } else setRect(null)
    nextBtn.current?.focus({ preventScroll: true })
  }, [step, target])

  const go = useCallback(
    (n: number) => {
      if (!list) return
      setI(Math.max(0, Math.min(list.length - 1, n)))
    },
    [list],
  )

  useEffect(() => {
    if (!list) return
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") finish()
      else if (e.key === "ArrowRight") setI((v) => Math.min(list.length - 1, v + 1))
      else if (e.key === "ArrowLeft") setI((v) => Math.max(0, v - 1))
    }
    window.addEventListener("keydown", k)
    return () => window.removeEventListener("keydown", k)
  }, [list, finish])

  if (!list || !step) return null
  const last = i === list.length - 1
  const hole = rect && {
    top: rect.top - PAD,
    left: rect.left - PAD,
    width: rect.width + PAD * 2,
    height: rect.height + PAD * 2,
  }
  const side = placement.split("-")[0] as Placement
  const arrowSide = ARROW_SIDE[side] ?? "top"
  const arrowData = middlewareData.arrow
  const StepIcon = step.Icon
  const titleId = `tour-title-${step.id}`
  const textId = `tour-text-${step.id}`

  return createPortal(
    <div
      className="game-tour fixed inset-0 z-[90]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={textId}
    >
      {/* 拦截点击：引导期间不误触底下的按钮 */}
      <div className="absolute inset-0" onClick={(e) => e.stopPropagation()} />
      {hole ? (
        <>
          <div
            aria-hidden
            className="pointer-events-none absolute rounded-2xl transition-[top,left,width,height] duration-300 ease-out motion-reduce:transition-none"
            style={{
              ...hole,
              /* 功能注释：遮罩挖洞 + 细珊瑚描边；不再叠白色光晕，避免冲淡目标按钮 */
              boxShadow:
                "0 0 0 9999px rgba(20,12,36,0.62), 0 0 0 2px var(--coral), 0 0 0 6px color-mix(in srgb, var(--coral) 22%, transparent)",
            }}
          />
          <div
            aria-hidden
            className="tour-spotlight-glow pointer-events-none absolute rounded-[1.1rem] border border-coral/50 transition-[top,left,width,height] duration-300 ease-out motion-reduce:hidden"
            style={{
              top: hole.top - 8,
              left: hole.left - 8,
              width: hole.width + 16,
              height: hole.height + 16,
            }}
          />
        </>
      ) : (
        <div aria-hidden className="absolute inset-0 bg-[rgba(20,12,36,0.62)]" />
      )}

      <div
        ref={refs.setFloating}
        className={`w-[296px] max-w-[calc(100vw-24px)] ${hole ? "" : "!left-1/2 !top-1/2 !-translate-x-1/2 !-translate-y-1/2"}`}
        style={
          hole
            ? { ...floatingStyles, visibility: isPositioned ? "visible" : "hidden" }
            : { position: "fixed" }
        }
      >
        <div className="tour-card-in relative">
          {hole && (
            <span
              ref={arrowRef}
              aria-hidden
              className="absolute z-10 size-3 rotate-45 bg-paper"
              style={{
                left: arrowData?.x != null ? arrowData.x : undefined,
                top: arrowData?.y != null ? arrowData.y : undefined,
                [arrowSide]: -6,
                /* 功能注释：箭头只描朝外的两条边，和卡片边框无缝相接 */
                borderStyle: "solid",
                borderColor: "color-mix(in srgb, var(--coral) 16%, white)",
                borderWidth:
                  arrowSide === "top"
                    ? "1px 0 0 1px"
                    : arrowSide === "bottom"
                      ? "0 1px 1px 0"
                      : arrowSide === "left"
                        ? "0 0 1px 1px"
                        : "1px 1px 0 0",
              }}
            />
          )}

          <div className="relative overflow-hidden rounded-2xl border border-[color:color-mix(in_srgb,var(--coral)_16%,white)] bg-paper shadow-[0_24px_60px_-18px_rgba(30,14,50,0.55),0_2px_6px_-2px_rgba(30,14,50,0.12)]">
            {/* 顶部进度条：贴卡片上沿，一眼看出走到第几步 */}
            <div className="flex h-1 w-full bg-ink/[0.06]" aria-hidden>
              <span
                className="h-full bg-gradient-to-r from-[var(--coral)] to-[var(--jade)] transition-[width] duration-500 ease-out motion-reduce:transition-none"
                style={{ width: `${((i + 1) / list.length) * 100}%` }}
              />
            </div>

            <div className="flex items-center justify-between gap-2 px-3 pt-2">
              <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.08em] text-coral">
                <span className="size-1.5 rounded-full bg-coral" />
                玩法引导
                <span className="text-[10.5px] font-semibold tracking-normal tabular-nums text-ink-soft/70">
                  {i + 1}
                  <span className="mx-0.5 text-ink-soft/35">/</span>
                  {list.length}
                </span>
              </span>
              <button
                type="button"
                onClick={finish}
                aria-label="关闭引导"
                className="-mr-1 flex size-6 items-center justify-center rounded-full text-ink-soft/70 transition hover:bg-ink/[0.06] hover:text-ink"
              >
                <IconClose width={13} height={13} />
              </button>
            </div>

            <div key={step.id} className="tour-step-in px-3 pb-3 pt-1.5">
              <div className="flex items-start gap-2.5">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-coral/[0.16] to-jade/[0.1] text-coral ring-1 ring-coral/15">
                  <StepIcon width={15} height={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <p id={titleId} className="text-[14.5px] font-bold leading-tight text-ink">
                    {step.title}
                  </p>
                  <p id={textId} className="mt-1 text-[12px] leading-[1.55] text-ink/80">
                    {step.text}
                  </p>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                {/* 步骤点：可直接跳到任意一步 */}
                <div className="flex items-center gap-1" role="tablist" aria-label="引导步骤">
                  {list.map((s, n) => (
                    <button
                      key={s.id}
                      type="button"
                      role="tab"
                      aria-selected={n === i}
                      aria-label={`第 ${n + 1} 步：${s.title}`}
                      onClick={() => go(n)}
                      className={`h-1.5 rounded-full transition-all duration-300 motion-reduce:transition-none ${
                        n === i ? "w-4 bg-coral" : n < i ? "w-1.5 bg-coral/45 hover:bg-coral/70" : "w-1.5 bg-ink/15 hover:bg-ink/30"
                      }`}
                    />
                  ))}
                </div>
                <span className="flex-1" />
                {i > 0 ? (
                  <button
                    type="button"
                    onClick={() => go(i - 1)}
                    className="inline-flex h-7 items-center gap-0.5 rounded-full px-2 text-[12px] font-semibold text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
                  >
                    <IconChevronLeft width={13} height={13} />
                    上一步
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={finish}
                    className="inline-flex h-7 items-center rounded-full px-2 text-[12px] font-medium text-ink-soft transition hover:bg-ink/[0.06] hover:text-ink"
                  >
                    跳过
                  </button>
                )}
                <button
                  ref={nextBtn}
                  type="button"
                  onClick={() => (last ? finish() : go(i + 1))}
                  className="inline-flex h-7 items-center gap-0.5 rounded-full bg-gradient-to-br from-[var(--coral)] to-[var(--jade)] pl-3 pr-2 text-[12px] font-bold text-white shadow-[0_10px_22px_-12px_var(--coral)] outline-none transition hover:brightness-105 focus-visible:ring-2 focus-visible:ring-coral/40 focus-visible:ring-offset-2 focus-visible:ring-offset-paper active:scale-[0.97]"
                >
                  {last ? "开始游玩" : "下一步"}
                  {!last && <IconChevronRight width={13} height={13} />}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    romancePortalRoot()!,
  )
}
