import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { IconCamera, IconClose, IconEye, IconImage, IconTrash } from "../lib/icons";
import { romancePortalRoot } from "../lib/romancePortalRoot";
import AvatarLibraryPicker from "./AvatarLibraryPicker";
import { drawProfileAvatar, takenAvatarKeys } from "../game/avatarPools";
import LocalAvatarCropFlow from "./LocalAvatarCropFlow";

/* —— 终端平铺分节标题：▌CODE 中文 ······ —— */
export function SectionHead({ code, cn, hint, right }: { code?: string; cn: string; hint?: string; right?: ReactNode }) {
  return (
    <h3 className="mb-2 mt-5 flex items-center gap-2">
      <span className="h-3.5 w-[3px] shrink-0 rounded-full bg-gradient-to-b from-[var(--jade)] to-[var(--coral)]" aria-hidden />
      {code && <span className="text-[11px] font-bold tracking-[0.25em] text-jade">{code}</span>}
      <span className={code ? "text-[12px] text-ink-soft" : "text-[13px] font-bold text-ink"}>{cn}</span>
      {hint && <span className="text-[11px] text-ink-soft">{hint}</span>}
      <span className="h-px flex-1 bg-gradient-to-r from-line to-transparent" />
      {right}
    </h3>
  );
}

/* —— 模态弹窗：遮罩 / 面板 / 标题栏 / 关闭钮全部取 index.css 的全局 ui-* 类（自绘弹窗也用同一套） —— */
const ModalDepth = createContext(0);

/* 所有弹窗共用 .ui-dialog：宽 min(1000px, 100vw-24px)、max-width 1000px，高度随内容，过高才封顶滚动
 * footer：钉在框底、不进滚动区；panelClassName：如建角向导 ui-dialog-create（85vw 居中弹窗） */
export function Modal({ title, onClose, children, footer, panelClassName, overlayClassName, heavyBackdrop, locked = false, hideHead = false, titleIcon, titleAction }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; panelClassName?: string; /** 功能注释：遮罩额外 class（如建角预览顶对齐，避免 chrome 下大块空白） */ overlayClassName?: string; heavyBackdrop?: boolean; /** 必须点内容里的按钮才能离开：遮罩、Esc、关闭钮都不收起 */ locked?: boolean; /** 功能注释：隐藏顶栏标题（建角向导贴顶时不再重复「路径·人设」） */ hideHead?: boolean; /** 标题左侧图标；传 false 隐藏，不传仍用默认星标 */ titleIcon?: ReactNode | false; /** 标题行右侧操作（如建角「随机」） */ titleAction?: ReactNode }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;
  // 嵌套弹窗：子弹窗先挂到 body（React 先提交子节点），按层级抬高 z-index 保证它在上层
  const depth = useContext(ModalDepth);
  // Esc 关闭最上层弹窗；打开期间锁住页面滚动（嵌套弹窗按计数恢复）。locked 时 Esc 只拦住，不调用 onClose。
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const all = document.querySelectorAll(".modal-sheet");
      if (all[all.length - 1] !== sheetRef.current) return;
      e.preventDefault();
      e.stopPropagation();
      if (lockedRef.current) return;
      // 游戏全屏中：Esc 先退出全屏；再按一次才关闭弹窗
      closeRef.current();
    };
    window.addEventListener("keydown", onKey);
    const b = document.body;
    const n = Number(b.dataset.modals ?? 0) + 1;
    b.dataset.modals = String(n);
    if (n === 1) b.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      const m = Number(b.dataset.modals ?? 1) - 1;
      b.dataset.modals = String(m);
      if (m <= 0) b.style.overflow = "";
    };
  }, []);
  const sheetRef = useRef<HTMLDivElement>(null);
  // 功能注释：优先挂到平台暗红壳，再回退 romance-host / body，保证弹窗继承当前皮肤 token
  const portalRoot = romancePortalRoot();
  if (!portalRoot) return null;
  return createPortal(
    <ModalDepth.Provider value={depth + 1}>
    <div className={`ui-overlay ui-overlay-modal z-50 ${heavyBackdrop ? "ui-overlay-heavy" : ""}${overlayClassName ? ` ${overlayClassName}` : ""}`} style={{ zIndex: 50 + depth * 10 }} onClick={locked ? undefined : onClose}>
      <div
        ref={sheetRef}
        className={`ui-sheet modal-sheet ui-dialog${panelClassName ? ` ${panelClassName}` : ""}${hideHead ? " ui-dialog--nohead" : ""}`}
        onClick={(e) => e.stopPropagation()}
        role={locked ? "alertdialog" : "dialog"}
        aria-modal="true"
        aria-label={title}
      >
        {!hideHead ? (
          <div className="ui-sheet-head-bar z-10 rounded-t-[var(--radius-ui-lg)]">
            <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3.5 sm:px-5">
              <h3 className="ui-title flex min-w-0 items-center gap-2 truncate sm:text-[17px]">
                {titleIcon === false ? null : (titleIcon ?? <span aria-hidden className="ui-dialog-brand-icon" style={{ backgroundImage: `url("${import.meta.env.BASE_URL}data/assets/LOGO.png")` }} />)}
                {title}
              </h3>
              {(titleAction || !locked) ? (
                <div className="flex shrink-0 items-center gap-1.5">
                  {titleAction}
                  {locked ? null : (
                    <button onClick={onClose} aria-label="关闭" className="ui-icon-btn">
                      <IconClose />
                    </button>
                  )}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
        <div className={`ui-dialog-body px-4 pb-5 sm:px-5 ${hideHead ? "pt-2.5" : "pt-2.5"}`}>{children}</div>
        {footer}
      </div>
    </div>
    </ModalDepth.Provider>,
    portalRoot,
  );
}

/* —— 头像：可编辑时点开操作菜单（查看 / 上传 / 头像库 / 恢复默认） —— */
export function Avatar({
  src,
  name,
  size = 48,
  onPick,
  editable = true,
  uploadDirectly = false,
  square = true,
  avatarSlot,
  excludeAvatars,
  appearance,
  fallback,
  onReset,
}: {
  src?: string;
  name: string;
  size?: number;
  onPick?: (dataUrl: string) => void;
  editable?: boolean;
  /** @deprecated 点头像一律出菜单；保留参数以免旧调用报错 */
  uploadDirectly?: boolean;
  square?: boolean;
  avatarSlot?: import("../lib/types").AvatarSlot | null;
  excludeAvatars?: readonly string[];
  appearance?: React.ComponentProps<typeof AvatarLibraryPicker>["appearance"];
  fallback?: string;
  /** 功能注释：恢复默认；未传则按人物资料重抽一张写入 onPick */
  onReset?: () => void;
}) {
  void uploadDirectly;
  const fileRef = useRef<HTMLInputElement>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  const [menuPos, setMenuPos] = useState<{ top: number; left: number } | null>(null);
  const [lib, setLib] = useState(false);
  const [preview, setPreview] = useState(false);
  const [broken, setBroken] = useState(false);
  useEffect(() => { setBroken(false); }, [src]);
  /** 功能注释：本地上传先进裁切+预览，确认后再写入 onPick */
  const [localFile, setLocalFile] = useState<File | null>(null);
  const pick = (f?: File) => {
    if (!f || !onPick) return;
    setLocalFile(f);
  };
  // 功能注释：name 偶发非字符串（脏 NPC），禁止 name?.trim() 崩页
  const initial = String(name ?? "").trim()[0] || "?";
  const canEdit = editable && !!onPick;
  const hasFace = !!(src && !broken);

  useLayoutEffect(() => {
    if (!menu || !btnRef.current) {
      setMenuPos(null);
      return;
    }
    const place = () => {
      const r = btnRef.current?.getBoundingClientRect();
      if (!r) return;
      const width = 152;
      const estH = 178;
      const left = Math.min(Math.max(10, r.left), window.innerWidth - width - 10);
      const below = r.bottom + 6;
      const top = below + estH > window.innerHeight - 10
        ? Math.max(10, r.top - estH - 8)
        : below;
      setMenuPos({ top, left });
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onDoc = (e: MouseEvent | TouchEvent) => {
      const t = e.target as Node | null;
      if (btnRef.current?.contains(t) || menuRef.current?.contains(t)) return;
      setMenu(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenu(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("touchstart", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("touchstart", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [menu]);

  const resetDefault = () => {
    setMenu(false);
    if (onReset) {
      onReset();
      return;
    }
    if (!onPick) return;
    const taken = takenAvatarKeys((excludeAvatars ?? []).map((avatar) => ({ avatar })), src);
    const hit = drawProfileAvatar(
      String(name || "avatar"),
      {
        name: String(name || ""),
        age: appearance?.age,
        identity: appearance?.role,
        gender: appearance?.gender,
      },
      avatarSlot,
      taken,
    );
    if (hit.url) onPick(hit.url);
  };

  const face = (
    <>
      {hasFace ? (
        <img src={src || undefined} alt="" className={`h-full w-full object-cover ${square ? "object-center" : ""}`} onError={() => setBroken(true)} />
      ) : (
        <span className="flex h-full w-full items-center justify-center font-serif font-bold text-jade" style={{ fontSize: size * 0.42 }}>
          {fallback ?? initial}
        </span>
      )}
      {/* 功能注释：相机标仅精细指针悬停或键盘聚焦时出现；触屏点一下会粘住 :hover，不能用 group-hover 常显 */}
      {canEdit && (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45 text-paper-2 opacity-0 transition-opacity group-focus-visible:opacity-100 [@media(hover:hover)_and_(pointer:fine)]:group-hover:opacity-100">
          <IconCamera width={size * 0.4} height={size * 0.4} />
        </span>
      )}
    </>
  );

  const shellClass = `group relative flex shrink-0 overflow-hidden ${square ? "" : "rounded-full"} border border-line bg-gradient-to-br from-jade/25 to-coral/15 ${canEdit ? "cursor-pointer" : "cursor-default"}`;
  const shellStyle = { width: size, height: size, ...(square ? { borderRadius: Math.max(6, Math.round(size * 0.18)) } : {}) };

  const portalRoot = romancePortalRoot();

  return (
    <>
      {canEdit ? (
        <button
          ref={btnRef}
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setMenu((v) => !v);
          }}
          className={shellClass}
          style={shellStyle}
          aria-label={`更换${name}的头像`}
          aria-expanded={menu}
          aria-haspopup="menu"
        >
          {face}
        </button>
      ) : (
        <span className={shellClass} style={shellStyle} aria-label={name}>
          {face}
        </span>
      )}

      {canEdit && (
        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif,image/*"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      )}

      {menu && menuPos && portalRoot
        ? createPortal(
            <div
              ref={menuRef}
              role="menu"
              aria-label="头像操作"
              className="avatar-action-menu fixed z-[80] w-[9.5rem] origin-top-left overflow-hidden rounded-[14px] py-0.5 text-[12.5px] font-semibold tracking-wide"
              style={{
                top: menuPos.top,
                left: menuPos.left,
                color: "color-mix(in srgb, var(--ink) 88%, var(--coral))",
                border: "1px solid color-mix(in srgb, var(--gold) 42%, var(--line))",
                background:
                  "linear-gradient(165deg, color-mix(in srgb, var(--paper) 86%, #fff8e8) 0%, color-mix(in srgb, var(--paper) 94%, var(--gold)) 100%)",
                boxShadow:
                  "0 14px 32px -16px rgba(48, 28, 8, 0.4), 0 4px 10px -6px rgba(48, 28, 8, 0.16), inset 0 1px 0 rgba(255,255,255,0.72)",
                animation: "avatarMenuIn 0.16s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {([
                {
                  key: "view",
                  label: "查看头像",
                  icon: <IconEye size={14} />,
                  disabled: !hasFace,
                  danger: false,
                  onClick: () => {
                    setMenu(false);
                    if (hasFace) setPreview(true);
                  },
                },
                {
                  key: "upload",
                  label: "上传图片",
                  icon: <IconCamera size={14} />,
                  disabled: false,
                  danger: false,
                  onClick: () => {
                    setMenu(false);
                    fileRef.current?.click();
                  },
                },
                {
                  key: "lib",
                  label: "头像库",
                  icon: <IconImage size={14} />,
                  disabled: false,
                  danger: false,
                  onClick: () => {
                    setMenu(false);
                    setLib(true);
                  },
                },
                {
                  key: "reset",
                  label: "恢复默认",
                  icon: <IconTrash size={14} />,
                  disabled: false,
                  onClick: resetDefault,
                },
                {
                  key: "cancel",
                  label: "取消",
                  icon: <IconClose size={14} />,
                  disabled: false,
                  onClick: () => setMenu(false),
                },
              ] as const).map((item, i) => (
                <div key={item.key}>
                  {i > 0 ? (
                    <div
                      className="mx-2.5 h-px"
                      style={{ background: "color-mix(in srgb, var(--gold) 22%, var(--line))" }}
                      aria-hidden
                    />
                  ) : null}
                  <button
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    className="flex w-full items-center gap-2 px-2.5 py-[7px] text-left transition disabled:cursor-not-allowed disabled:opacity-35"
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = "color-mix(in srgb, var(--gold) 14%, transparent)";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = "transparent";
                    }}
                    onClick={item.onClick}
                  >
                    <span
                      className="grid h-6 w-6 shrink-0 place-items-center rounded-md"
                      style={{
                        color: "color-mix(in srgb, var(--ink) 55%, var(--gold))",
                        background: "color-mix(in srgb, var(--gold) 14%, var(--paper))",
                        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.55)",
                      }}
                      aria-hidden
                    >
                      {item.icon}
                    </span>
                    <span className="min-w-0 flex-1 leading-none">{item.label}</span>
                  </button>
                </div>
              ))}
              <style>{`
                @keyframes avatarMenuIn {
                  from { opacity: 0; transform: translateY(-4px) scale(0.97); }
                  to { opacity: 1; transform: none; }
                }
                @media (prefers-reduced-motion: reduce) {
                  .avatar-action-menu { animation: none !important; }
                }
              `}</style>
            </div>,
            portalRoot,
          )
        : null}

      {preview && hasFace && portalRoot
        ? createPortal(
            <div
              className="fixed inset-0 z-[90] flex items-center justify-center p-6"
              style={{
                background: "radial-gradient(ellipse at center, rgba(20,12,8,0.55), rgba(0,0,0,0.84))",
                backdropFilter: "blur(6px)",
              }}
              role="dialog"
              aria-modal="true"
              aria-label="查看头像"
              onClick={() => setPreview(false)}
            >
              <button
                type="button"
                aria-label="关闭"
                className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full text-white transition hover:bg-white/20"
                style={{ background: "rgba(255,255,255,0.14)", boxShadow: "0 8px 20px -10px rgba(0,0,0,0.5)" }}
                onClick={() => setPreview(false)}
              >
                <IconClose size={18} />
              </button>
              <img
                src={src || undefined}
                alt=""
                className="max-h-[86%] max-w-[min(92vw,420px)] rounded-[1.25rem] object-contain"
                style={{ boxShadow: "0 28px 60px -24px rgba(0,0,0,0.65), 0 0 0 1px rgba(255,255,255,0.12)" }}
                onClick={(e) => e.stopPropagation()}
              />
            </div>,
            portalRoot,
          )
        : null}

      {/* 弹窗经 portal 渲染，但 React 事件仍沿组件树冒泡：拦住，免得点遮罩又触发外层按钮 */}
      {lib && onPick && (
        <span className="contents" onClick={(e) => e.stopPropagation()}>
          <AvatarLibraryPicker
            name={name}
            current={src}
            slot={avatarSlot}
            appearance={appearance}
            taken={takenAvatarKeys((excludeAvatars ?? []).map((avatar) => ({ avatar })), src)}
            onPick={(url) => {
              onPick(url);
              setLib(false);
            }}
            onUpload={() => {
              setLib(false);
              fileRef.current?.click();
            }}
            onClose={() => setLib(false)}
          />
        </span>
      )}
      {localFile && onPick ? (
        <span className="contents" onClick={(e) => e.stopPropagation()}>
          <LocalAvatarCropFlow
            file={localFile}
            onDone={(dataUrl) => {
              onPick(dataUrl);
              setLocalFile(null);
            }}
            onCancel={() => setLocalFile(null)}
          />
        </span>
      ) : null}
    </>
  );
}

/* —— SVG 进度条 —— */
export function Meter({ value, max, tone = "jade", height = 8 }: { value: number; max: number; tone?: string; height?: number }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const color =
    tone === "coral" ? "var(--coral)" : tone === "gold" ? "var(--gold)" : tone === "danger" ? "var(--danger)" : "var(--jade)";
  const gid = `mg-${tone}`;
  return (
    <svg width="100%" height={height} className="overflow-visible" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.35" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect x="0" y="0" width="100%" height={height} rx={height / 2} fill="color-mix(in srgb, var(--ink-soft) 18%, transparent)" />
      <rect x="0" y="0" width={`${pct}%`} height={height} rx={height / 2} fill={color} style={{ transition: "width 0.6s cubic-bezier(.2,.7,.2,1)" }} />
      <rect x="0" y="0" width={`${pct}%`} height={height} rx={height / 2} fill={`url(#${gid})`} style={{ transition: "width 0.6s cubic-bezier(.2,.7,.2,1)" }} />
    </svg>
  );
}

/* —— 能力进度条：圆角轨道 + 主题色填充 + 顶部高光（替代旧的 [▮▮▯] 文本条） —— */
const BAR_FILL: Record<string, string> = {
  jade: "from-[var(--jade)] to-[var(--jade-deep)]",
  coral: "from-[var(--coral)] to-[var(--jade)]",
  gold: "from-[var(--gold)] to-[var(--coral)]",
  danger: "from-[var(--danger)] to-[var(--coral)]",
};
/** 属性色：主题色名（jade/coral/gold/danger）→ CSS 变量；#hex 为创作者自定义色 */
export const toneColor = (tone?: string) => (!tone ? "var(--jade)" : tone.startsWith("#") ? tone : `var(--${tone})`);
/** 档位徽章样式（随属性色） */
export const toneChip = (tone?: string) => { const c = toneColor(tone); return { color: c, borderColor: `color-mix(in srgb, ${c} 40%, transparent)`, background: `color-mix(in srgb, ${c} 10%, transparent)` }; };
export function BlockBar({ value, max, min = 0, tone = "jade" }: { value: number; max: number; min?: number; tone?: string; cells?: number }) {
  const pct = Math.max(0, Math.min(100, ((value - min) / (max - min || 1)) * 100));
  const custom = tone.startsWith("#");
  return (
    <span role="progressbar" aria-valuenow={value} aria-valuemax={max} className="relative block h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-ink-soft/15 ring-1 ring-inset ring-line/60">
      <span
        className={`absolute inset-y-0 left-0 rounded-full bg-gradient-to-r ${custom ? "" : BAR_FILL[tone] ?? BAR_FILL.jade} transition-[width] duration-700 ease-out`}
        style={{ width: `${pct}%`, ...(custom ? { background: `linear-gradient(to right, ${tone}, color-mix(in srgb, ${tone} 70%, black))` } : {}) }}
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 rounded-full bg-white/35" />
      </span>
    </span>
  );
}

/* —— 键 ······ 值：中间虚线延伸（终端读出行） —— */
export function LeaderRow({ k, v, tone = "text-ink" }: { k: string; v: ReactNode; tone?: string }) {
  return (
    <div className="flex items-baseline gap-2 text-[13px]">
      <span className="shrink-0 text-ink-soft">{k}</span>
      <span className="min-w-[1rem] flex-1 translate-y-[-0.28em] border-b border-dotted border-line" aria-hidden />
      <span className={`min-w-0 shrink truncate text-right ${tone}`}>{v}</span>
    </div>
  );
}

/* —— 好感度等级 —— */
export function affinityLevel(a: number, isFamily = false): { text: string; tone: string } {
  if (isFamily) {
    // 亲人只谈亲疏与好感，绝不带任何暧昧/心动色彩
    if (a >= 65) return { text: "至亲至爱", tone: "jade" };
    if (a >= 40) return { text: "血浓于水", tone: "jade" };
    if (a >= 20) return { text: "亲近和睦", tone: "jade" };
    if (a >= 1) return { text: "尚算融洽", tone: "gold" };
    if (a <= -40) return { text: "反目成仇", tone: "danger" };
    if (a <= -1) return { text: "心生嫌隙", tone: "danger" };
    return { text: "形同陌路", tone: "gold" };
  }
  if (a >= 65) return { text: "情愫暗生", tone: "coral" };
  if (a >= 40) return { text: "亲密无间", tone: "jade" };
  if (a >= 20) return { text: "渐生好感", tone: "jade" };
  if (a >= 1) return { text: "点头之交", tone: "gold" };
  if (a <= -40) return { text: "势同水火", tone: "danger" };
  if (a <= -1) return { text: "心存芥蒂", tone: "danger" };
  return { text: "萍水相逢", tone: "gold" };
}

export function Chip({ children, tone = "line" }: { children: ReactNode; tone?: string }) {
  const cls = ["jade", "coral", "gold", "danger"].includes(tone) ? `tone-${tone}` : "";
  return <span className={`ui-chip text-[11px] ${cls}`}>{children}</span>;
}

/** 功能注释：物品 / 好感 / 属性变动色调——获得与结识偏珊瑚；压力等反向属性「减」算好事 */
export function changeChipTone(c: string): string {
  if (/获得物品|初遇|结识/.test(c)) return "coral";
  if (/失去|损坏|破裂|失败|中断|敌意/.test(c)) return "danger";
  const m = c.match(/([+＋\-−－])\s*\d/);
  if (m) {
    const up = m[1] === "+" || m[1] === "＋";
    const inverted = /压力|疲劳|负面|黑料|焦虑|花费|支出|消耗|敌意/.test(c);
    return (inverted ? !up : up) ? "jade" : "danger";
  }
  return "jade";
}

/** 功能注释：本回合变动归类——属性 / 人物 / 物品 / 其他，供结算面板分行 */
export type TurnChangeGroupKey = "attr" | "people" | "item" | "other";
export function classifyTurnChange(c: string): TurnChangeGroupKey {
  const s = String(c ?? "").trim();
  if (!s) return "other";
  if (/获得物品|失去「|获得「|失去物品/.test(s)) return "item";
  if (/好感|爱慕|初遇|结识|更名|与.+关系/.test(s)) return "people";
  if (/声望|资金|银两|行动点|余额/.test(s)) return "attr";
  if (/\s*[+＋\-−－]\s*\d/.test(s)) return "attr";
  return "other";
}

const TURN_CHANGE_GROUP_META: { key: TurnChangeGroupKey; label: string }[] = [
  { key: "attr", label: "属性" },
  { key: "people", label: "人物" },
  { key: "item", label: "物品" },
  { key: "other", label: "其他" },
];

export function groupTurnChanges(changes: string[]): { key: TurnChangeGroupKey; label: string; items: string[] }[] {
  const buckets: Record<TurnChangeGroupKey, string[]> = { attr: [], people: [], item: [], other: [] };
  for (const c of changes) {
    const t = String(c ?? "").trim();
    if (!t) continue;
    buckets[classifyTurnChange(t)].push(t);
  }
  return TURN_CHANGE_GROUP_META.filter((g) => buckets[g.key].length > 0).map((g) => ({
    key: g.key,
    label: g.label,
    items: buckets[g.key],
  }));
}

/** 关系计量：5 枚图标按百分比填充（支持部分填充）。glyph=heart 爱慕 / leaf 友好。color 为填充色，track 为空心底色。 */
export function HeartMeter({
  pct,
  color = "var(--coral)",
  track = "color-mix(in srgb, var(--ink-soft) 22%, transparent)",
  size = 14,
  glyph = "heart",
}: {
  pct: number;
  color?: string;
  track?: string;
  size?: number;
  glyph?: "heart" | "leaf";
}) {
  const p = Math.max(0, Math.min(100, pct));
  // 心形 / 绿叶（实心 path，便于 clipPath 分段填充；叶身与 ContactIcon.leaf 同源）
  const d =
    glyph === "leaf"
      ? "M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"
      : "M12 21s-7.5-4.6-9.6-9.2C.9 8.4 3 4.5 6.7 4.5c2.1 0 3.6 1.2 4.3 2.6h2c.7-1.4 2.2-2.6 4.3-2.6 3.7 0 5.8 3.9 4.3 7.3C19.5 16.4 12 21 12 21z";
  const stem = glyph === "leaf" ? "M5 19 13 11" : null;
  return (
    <span role="meter" aria-valuenow={Math.round(p)} aria-valuemin={0} aria-valuemax={100} className="inline-flex items-center gap-[3px]">
      {Array.from({ length: 5 }, (_, i) => {
        const f = Math.max(0, Math.min(1, p / 20 - i));
        const clip = { clipPath: `inset(0 ${(1 - f) * 100}% 0 0)` };
        return (
          <svg key={i} width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
            <path d={d} fill={track} />
            <path d={d} fill={color} style={clip} />
            {stem && (
              <>
                <path d={stem} fill="none" stroke={track} strokeWidth="1.6" strokeLinecap="round" />
                <path d={stem} fill="none" stroke={color} strokeWidth="1.6" strokeLinecap="round" style={clip} />
              </>
            )}
          </svg>
        );
      })}
    </span>
  );
}

/* 「本回合动向」：展示 AI 经 tabs 分发给该 Tab 的一句话摘要（只在当前回合显示，过期即隐藏） */
export function TabDigest({ digest, turn }: { digest?: { text: string; turn: number }; turn: number }) {
  if (!digest || digest.turn !== turn) return null;
  return (
    <p className="mb-3 flex items-start gap-2 rounded-xl border border-jade/25 bg-jade/[0.06] px-3 py-2 text-[12px] leading-relaxed text-ink">
      <span className="mt-[3px] shrink-0 rounded-[4px] bg-jade/15 px-1.5 text-[10px] font-bold leading-[16px] text-jade">本回合</span>
      <span className="min-w-0">{digest.text}</span>
    </p>
  );
}
