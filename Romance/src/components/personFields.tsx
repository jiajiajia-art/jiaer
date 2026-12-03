import { IconBook, IconExternal, IconPencil, IconThought } from "../lib/icons";
/* 人物档案·统一字段块——「人脉」与「艺人」两处详情共用同一套字段，
 * 保证每个人展示的属性集合一致（缺省一律显示占位，不会这人有那人没有）。
 * 纯展示、确定性，不调用 AI。 */
import { useState, type ReactNode } from "react";
import { STAT_LABELS, dossierStatKeys, statRange, type StatKey } from "../game/data";
import { Chip, HeartMeter, Modal } from "./ui";
import { useGame } from "../store/gameCtx";
import { kbOf, type KbMem } from "../game/npcKnowledge";
import { gameTimeLabel } from "../game/phone";
import { PLAYER_REF, relationsOf } from "../game/relNet";
import { openPerson } from "../lib/openPerson";
import type { GameState } from "../lib/types";
import type { Credit, FamilyRef } from "../worlds/star2005/content";

const UNKNOWN = "尚未得知";

/**
 * 功能注释：个人能力两列卡——键与标签一律来自作品 stats 配置（dossierStatKeys），
 * 不写死容貌/演技/歌艺；无配置时整块提示，不假装娱乐圈八维。
 * 每张卡：左属性名、右数值、下一条皮肤色进度条。
 */
export function StatBars({ stats }: { stats?: Record<string, number> | null }) {
  const keys = dossierStatKeys();
  if (!keys.length) {
    return <p className="text-[12.5px] text-[color:var(--ink-soft)]">本作品尚未配置个人能力</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-2">
      {keys.map((k) => {
        const v = stats?.[k];
        const { min, max } = statRange(k as StatKey);
        const pct = typeof v === "number" ? Math.max(0, Math.min(1, (v - min) / Math.max(1, max - min))) : 0;
        const fill = Math.round(pct * 100);
        return (
          <div
            key={k}
            className="rounded-[var(--radius-ui-sm)] border border-line bg-paper px-3 py-2 shadow-[var(--shadow-ui)]"
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[12.5px] font-semibold text-ink">{STAT_LABELS[k]}</span>
              <span className="shrink-0 font-serif text-[14px] font-extrabold tabular-nums text-ink">
                {typeof v === "number" ? v : "—"}
              </span>
            </div>
            <span
              className="relative mt-1.5 block h-1.5 w-full overflow-hidden rounded-full bg-ink/20"
              role="progressbar"
              aria-valuenow={typeof v === "number" ? v : 0}
              aria-valuemin={min}
              aria-valuemax={max}
              aria-label={STAT_LABELS[k]}
            >
              <span
                className="absolute inset-y-0 left-0 rounded-full bg-coral"
                style={{ width: `${fill}%` }}
              />
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** 功能注释：人物卡内爱慕/好感行——左名称、中进度条、右数值；compact 去掉五心/五叶、行高更矮 */
export function BondMeterRow({
  label,
  value,
  pct,
  onChange,
  min = 0,
  max = 100,
  bipolar = false,
  compact = false,
  glyph = "heart",
}: {
  label: string;
  value: number;
  pct: number;
  onChange?: (v: number) => void;
  min?: number;
  max?: number;
  /** 双向条：以中点为 0，正值向右填充、负值向左填充（用于可为负的好感） */
  bipolar?: boolean;
  compact?: boolean;
  /** heart=爱慕红心；leaf=友好绿叶 */
  glyph?: "heart" | "leaf";
}) {
  const p = Math.max(0, Math.min(100, pct));
  const neg = bipolar && value < 0;
  const fillStyle = bipolar
    ? { left: `${Math.min(50, p)}%`, width: `${Math.abs(p - 50)}%` }
    : { left: 0, width: `${p}%` };
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const meterColor = neg ? "var(--ink-soft)" : glyph === "leaf" ? "var(--jade)" : "var(--coral)";
  return (
    <div className={`flex items-center gap-1.5 ${compact ? "py-0.5" : "py-1"}`}>
      <span className={`shrink-0 font-bold text-ink ${compact ? "w-7 text-[11px]" : "w-8 text-[12px]"}`}>{label}</span>
      {!compact && (
        <HeartMeter
          pct={bipolar ? Math.abs(p - 50) * 2 : p}
          color={meterColor}
          track="color-mix(in srgb, var(--line) 80%, transparent)"
          size={13}
          glyph={glyph}
        />
      )}
      <div className={`relative min-w-0 flex-1 ${compact ? "h-3.5" : "h-4"}`}>
        <div className={`absolute inset-x-0 top-1/2 -translate-y-1/2 overflow-hidden rounded-full bg-ink/15 ${compact ? "h-1" : "h-1.5"}`}>
          <div className={`absolute inset-y-0 rounded-full ${neg ? "bg-ink-soft" : "bg-coral"}`} style={fillStyle} />
          {bipolar && <span aria-hidden className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-ink/35" />}
        </div>
        <span
          aria-hidden
          className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-paper ${compact ? "h-2.5 w-2.5 shadow-[0_0_0_1.5px_var(--coral)]" : "h-3 w-3 shadow-[0_0_0_2px_var(--coral)]"}`}
          style={{ left: `${p}%`, ...(neg ? { boxShadow: compact ? "0 0 0 1.5px var(--ink-soft)" : "0 0 0 2px var(--ink-soft)" } : null) }}
        />
        {onChange && (
          <input
            type="range"
            min={min}
            max={max}
            step={1}
            value={value}
            aria-label={label}
            onChange={(e) => onChange(clamp(Number(e.target.value)))}
            className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
          />
        )}
      </div>
      <span className={`shrink-0 text-right font-bold tabular-nums ${compact ? "w-7 text-[12px]" : "w-9 text-[13px]"} ${neg ? "text-ink-soft" : "text-ink"}`}>{value}</span>
    </div>
  );
}

/* 亲属/主演引用：命中花名册者可点击跳转，否则纯文本（附备注） */
function RefName({ r, onOpenPerson }: { r: FamilyRef; onOpenPerson?: (id: string) => void }) {
  const label = r.note ? `${r.name}（${r.note}）` : r.name;
  if (r.id && onOpenPerson)
    return (
      <button onClick={() => onOpenPerson(r.id!)} className="text-jade underline decoration-dotted underline-offset-2 transition hover:text-coral">
        {label} <IconExternal size={10} />
      </button>
    );
  return <span className="text-ink">{label}</span>;
}

/* 作品详情弹窗：角色分工 + 剧情 + 主演联动（确定性静态数据，不调用 AI） */
export function WorkModal({ credit, onOpenPerson, onClose }: { credit: Credit; onOpenPerson?: (id: string) => void; onClose: () => void }) {
  const c = credit;
  return (
    <Modal panelClassName="ui-dialog-game" title={`《${c.title}》`} onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Chip tone="jade">{c.role}</Chip>
        {c.genre && <Chip>{c.genre}</Chip>}
        {c.year && <Chip tone="gold">{c.year} 年</Chip>}
      </div>
      {c.synopsis && (
        <>
          <p className="mb-1.5 text-[12px] font-bold tracking-[0.2em] text-jade">▌剧情</p>
          <p className="story-prose mb-4 text-[13.5px] leading-relaxed text-ink/90">{c.synopsis}</p>
        </>
      )}
      {(c.lead || (c.costars?.length ?? 0) > 0) && (
        <>
          <p className="mb-1.5 text-[12px] font-bold tracking-[0.2em] text-jade">▌主演</p>
          <div className="mb-3 flex flex-wrap gap-x-3 gap-y-1 text-[13px]">
            {c.lead && <RefName r={c.lead} onOpenPerson={onOpenPerson} />}
            {c.costars?.map((r, i) => <RefName key={i} r={r} onOpenPerson={onOpenPerson} />)}
          </div>
        </>
      )}
      {c.note && <p className="text-[12px] italic text-ink-soft">{c.note}</p>}
    </Modal>
  );
}

/* 详版代表作：可点击的作品条，点开看剧情/主演；区分执导与主演由内容池 role 决定 */
export function CreditsList({ credits, onOpenPerson }: { credits: Credit[]; onOpenPerson?: (id: string) => void }) {
  const [sel, setSel] = useState<number | null>(null);
  if (!credits.length) return <span className="text-[13px] text-ink-soft/70">暂无</span>;
  return (
    <>
      <div className="flex flex-wrap gap-2">
        {credits.map((c, i) => (
          <button
            key={i}
            onClick={() => setSel(i)}
            className="rounded-sm border border-dashed border-coral/50 px-2.5 py-1 text-[12.5px] text-coral transition hover:bg-coral/10"
          >
            《{c.title}》<span className="ml-1 text-[10px] text-ink-soft">{c.role}</span>
          </button>
        ))}
      </div>
      {sel !== null && <WorkModal credit={credits[sel]} onOpenPerson={onOpenPerson} onClose={() => setSel(null)} />}
    </>
  );
}

/* 代表作：去重后铺开；无则「暂无」 */
export function WorksChips({ works, plain }: { works: string[]; plain?: boolean }) {
  const uniq = [...new Set(works)];
  return (
    <div className="flex flex-wrap gap-2">
      {uniq.length ? (
        uniq.map((t) => (
          <Chip key={t} tone="coral">
            {plain ? t : `《${t}》`}
          </Chip>
        ))
      ) : (
        <span className="text-[13px] text-ink-soft/70">暂无</span>
      )}
    </div>
  );
}

/* ═══ 统一人物资料块 ═══
 * 游戏里所有「人物资料」（人脉详情 / 艺人资料 / 场景里的履历详情）都用这一套：
 * 分组与字段顺序固定，任何人缺哪项都显示「尚未得知」，不会这人有那人没有。 */
export const BASIC_FIELDS = ["职业", "性别", "年龄", "所属", "与你"] as const;
export const RELATION_FIELDS = ["现任", "前任", "父母", "子女", "其他"] as const;
type BasicKey = (typeof BASIC_FIELDS)[number];
type RelationKey = (typeof RELATION_FIELDS)[number];

const isEmpty = (v: ReactNode) => v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && v.length === 0);

export function ProfileRow({ label, children }: { label: string; children?: ReactNode }) {
  return (
    <div className="flex items-center gap-3 border-b border-dashed border-line/60 py-2 text-[13px] last:border-b-0">
      <span className="w-12 shrink-0 text-[11.5px] font-semibold tracking-wider text-ink-soft">{label}</span>
      <span className="min-w-0 flex-1 break-words text-ink">{isEmpty(children) ? <span className="text-ink-soft/70">{UNKNOWN}</span> : children}</span>
    </div>
  );
}

export function ProfileGroup({ title, children, compact = false }: { title: string; children: ReactNode; compact?: boolean }) {
  return (
    <section className="mb-0">
      <p className="mb-1.5 px-0.5 text-[13px] font-bold tracking-wide text-ink">{title}</p>
      {compact ? children : <div className="rounded-[var(--radius-ui)] border border-line bg-paper-2/80 px-3 py-1.5 shadow-[var(--shadow-ui)]">{children}</div>}
    </section>
  );
}

/* 基本资料：两列小卡片，短字段并排，「与你」这类长文案独占一行 */
export function ProfileBasics({ values }: { values: Partial<Record<BasicKey, ReactNode>> }) {
  // 属性：两列描边小卡（职业 / 与你 已在顶部名片展示，这里不重复）
  return (
    <section className="mb-4">
      <p className="mb-1.5 text-[13px] font-bold text-coral">属性</p>
      <div className="grid grid-cols-2 gap-2">
        {BASIC_FIELDS.filter((k) => k !== "职业" && k !== "与你").map((k) => (
          <div key={k} className="flex min-h-[48px] items-center gap-1.5 rounded-2xl border border-coral/30 bg-paper-2 px-3 py-2 text-[13px]">
            <span className="shrink-0 text-ink-soft">{k}</span>
            <b className="min-w-0 flex-1 break-words font-bold text-ink">{isEmpty(values[k]) ? <span className="font-normal text-ink-soft/60">{UNKNOWN}</span> : values[k]}</b>
          </div>
        ))}
      </div>
    </section>
  );
}

/* 情感关系：人物档案固定三列——现任伴侣 / 父母 / 子女；颜色与圆角读皮肤变量。
 * 父母分三态：明确设定的人物 / 明确设定没有父母（noParents）/ 未设定（「未知」）；其余空列「暂无记录」。
 * compact：主角档案等窄栏用更矮行高与分隔线，避免空态撑出大块留白。 */
const NO_RELATION = "暂无记录";
const EMOTION_COLS: { key: RelationKey; label: string }[] = [
  { key: "现任", label: "现任伴侣" },
  { key: "父母", label: "父母" },
  { key: "子女", label: "子女" },
];
export function ProfileRelations({ values, noParents, compact = false }: { values: Partial<Record<RelationKey, ReactNode>>; noParents?: boolean; compact?: boolean }) {
  return (
    <section className="mb-0">
      <p className={`font-bold text-ink ${compact ? "mb-1 text-[12px]" : "mb-1.5 text-[13px]"}`}>情感关系</p>
      <div
        className={`grid grid-cols-3 divide-x divide-line/70 overflow-hidden rounded-[var(--radius-ui-sm)] border border-line/80 bg-paper-2/70 ${
          compact ? "py-1.5" : "py-2"
        }`}
      >
        {EMOTION_COLS.map(({ key, label }) => {
          const empty = isEmpty(values[key]);
          const none = key !== "父母" ? NO_RELATION : noParents ? "无（已明确设定）" : "未知";
          return (
            <div key={key} className={`flex flex-col items-center justify-center px-1.5 text-center ${compact ? "min-h-[36px] gap-0.5" : "min-h-[44px] gap-1"}`}>
              <span className={`font-semibold tracking-wide text-ink-soft ${compact ? "text-[10.5px]" : "text-[11px]"}`}>{label}</span>
              <span className={`min-w-0 break-words font-bold leading-snug text-ink ${compact ? "text-[12px]" : "text-[12.5px]"}`}>
                {empty ? <span className="font-normal text-ink-soft/80">{none}</span> : values[key]}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** 功能注释：情感关系可点人名——主角跳档案，其他人开人脉详情；onNavigate 可顺带关掉当前弹窗 */
export function RelRefChips({ refs, onNavigate }: { refs: FamilyRef[]; onNavigate?: () => void }) {
  const { game } = useGame();
  if (!refs.length || !game) return null;
  return (
    <span className="flex flex-wrap justify-center gap-1">
      {refs.map((r, i) => {
        const label = r.note ? `${r.name}（${r.note}）` : r.name;
        if (r.id === PLAYER_REF || r.id === "__player__") {
          return (
            <button
              key={i}
              type="button"
              onClick={() => {
                onNavigate?.();
                window.dispatchEvent(new CustomEvent("star:navtab", { detail: "sim" }));
              }}
              className="rounded px-1 py-px text-[11px] font-semibold text-jade underline-offset-2 transition hover:underline"
            >
              {label}
            </button>
          );
        }
        const target = r.id ? (game.npcs.find((n) => n.id === r.id) || (game.sim.npcs ?? []).find((n) => n.id === r.id)) : undefined;
        return target ? (
          <button
            key={i}
            type="button"
            onClick={() => {
              onNavigate?.();
              openPerson(target.id);
            }}
            className="inline-flex items-center gap-0.5 rounded px-1 py-px text-[11px] font-semibold text-jade underline-offset-2 transition hover:underline"
          >
            {label}
            <IconExternal size={9} />
          </button>
        ) : (
          <span key={i} className="rounded px-1 py-px text-[11px] text-ink-soft">{label}</span>
        );
      })}
    </span>
  );
}

/* 情感关系汇总（人脉详情 / 场景人物资料 / 艺人资料 / 主角档案共用）：统一取自人物关系网（game/relNet）。
 * 不按姓氏或常识猜人；身份原文点名了花名册里的配偶时，现任伴侣与身份对齐。noParents = 明确设定了没有父母（区别于「未知」）。 */
export { PLAYER_REF } from "../game/relNet";
export function relationRefsOf(game: GameState | null | undefined, pid: string): Record<RelationKey, FamilyRef[]> & { noParents: boolean } {
  const r = relationsOf(game, pid);
  const refs = (k: RelationKey): FamilyRef[] => r[k].map((x) => ({ id: x.id, name: x.name, ...(x.note ? { note: x.note } : {}) }));
  return { 现任: refs("现任"), 前任: refs("前任"), 父母: refs("父母"), 子女: refs("子女"), 其他: refs("其他"), noParents: r.noParents };
}

/* 所属：从身份文案里取「某某公司 / 事务所 / 工作室」等机构名，取不到则留空（显示尚未得知） */
export function affiliationOf(identity?: string): string | undefined {
  const m = (identity ?? "").match(/[一-龥A-Za-z]{2,12}(事务所|传媒|影业|娱乐|工作室|公司|集团|剧团|电视台|学院)/);
  return m?.[0];
}

/* 统一人物名片：所有人物资料弹窗共用的头部（渐变底 + 光环头像 + 名字 + 身份 + 标签），children 放名片内的附加区（如情感调节） */
export function ProfileHero({ name, sub, avatar, avatarSrc, tags, dim, children, action, facts, badge, aside }: { badge?: ReactNode; aside?: ReactNode; name: string; facts?: Record<string, ReactNode>; sub?: ReactNode; avatar?: ReactNode; avatarSrc?: string; tags?: ReactNode; dim?: boolean; children?: ReactNode; action?: ReactNode }) {
  const fs = facts ? Object.entries(facts).filter(([, v]) => !isEmpty(v)) : [];
  return (
    <section className="relative mb-4 overflow-hidden rounded-[22px] border border-line/80 bg-gradient-to-br from-[var(--jade)]/14 via-paper to-[var(--coral)]/16 p-4 shadow-[0_12px_30px_-18px_rgba(120,90,200,0.35)]">
      <div aria-hidden className="pointer-events-none absolute -right-8 -top-8 h-32 w-32 rounded-full bg-coral/15 blur-2xl" />
      <div aria-hidden className="pointer-events-none absolute -left-8 -bottom-8 h-32 w-32 rounded-full bg-jade/15 blur-2xl" />
      <div className="relative flex items-start gap-3.5">
        <div className="flex shrink-0 flex-col items-center gap-2">
          <div className={`relative rounded-[18px] bg-gradient-to-br from-[var(--coral)] via-[var(--gold)] to-[var(--jade)] p-[2px] shadow-[0_8px_20px_-10px_rgba(200,90,130,0.6)] ${dim ? "opacity-60 grayscale" : ""}`}>
            <div className="rounded-[16px] bg-paper p-[2px]">
              {avatar ?? (avatarSrc
                ? <img src={(avatarSrc) || undefined} alt={name} className="h-[68px] w-[68px] rounded-[14px] object-cover object-top" />
                : <span className="grid h-[68px] w-[68px] place-items-center rounded-[14px] bg-gradient-to-br from-jade/25 to-coral/25 font-serif text-[26px] font-black text-ink/70">{name.charAt(0)}</span>)}
            </div>
            {badge != null && (
              <span className="absolute -left-2 -top-2 grid h-7 w-7 place-items-center">
                <svg viewBox="0 0 24 24" className="absolute inset-0 h-full w-full drop-shadow-[0_2px_4px_rgba(200,60,110,0.45)]" aria-hidden><path d="M12 21s-7.5-4.6-9.6-9.3C.9 8.3 3 4.5 6.6 4.5c2.2 0 3.6 1.3 5.4 3.3 1.8-2 3.2-3.3 5.4-3.3 3.6 0 5.7 3.8 4.2 7.2C19.5 16.4 12 21 12 21z" fill="var(--coral)" stroke="#fff" strokeWidth="1.4" /></svg>
                <span className="relative -mt-0.5 text-[10px] font-black tabular-nums text-white">{badge}</span>
              </span>
            )}
          </div>
          {action}
        </div>
        <div className="min-w-0 flex-1 pt-0.5">
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line/60 pb-1.5">
            <h2 className="truncate font-serif text-[24px] font-black leading-tight tracking-wide text-ink">{name}</h2>
            {aside && <span className="rounded-full border border-line/70 bg-paper/80 px-2.5 py-0.5 text-[11px] font-semibold text-ink-soft">{aside}</span>}
          </div>
          {sub && <p className="mt-1 truncate text-[12.5px] font-medium text-ink-soft">{sub}</p>}
          {fs.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5 text-[11.5px]">
              {fs.map(([k, v]) => (
                <span key={k} className="inline-flex items-center gap-1 rounded-full border border-line/70 bg-paper/85 px-2.5 py-0.5">
                  <span className="text-ink-soft">{k}</span>
                  <b className="font-bold text-ink">{v}</b>
                </span>
              ))}
            </div>
          )}
          {tags && <div className="mt-2 flex flex-wrap items-center gap-1.5">{tags}</div>}
          {children && <div className="mt-2.5">{children}</div>}
        </div>
      </div>
    </section>
  );
}

/* 人物简介：左竖线引文（外貌性格）+ 虚线框（身世背景） */
export function ProfileBio({ bio, story, compact = false }: { bio?: string; story?: string; compact?: boolean }) {
  if (!bio && !story) return null;
  return (
    <div className={compact ? "mb-2 space-y-2" : "mb-4 space-y-3"}>
      {bio && (
        <p className={`story-prose border-l-[3px] border-coral/70 pl-3 text-ink/90 ${compact ? "text-[13px] leading-[1.7]" : "text-[14px] leading-[1.85]"}`}>
          {bio}
        </p>
      )}
      {story && (
        <p className={`rounded-xl border-2 border-dashed border-coral/35 bg-paper-2/70 text-ink/85 ${compact ? "px-3 py-2 text-[12.5px] leading-[1.7]" : "px-3.5 py-3 text-[13px] leading-[1.8]"}`}>
          {story}
        </p>
      )}
    </div>
  );
}

/* TA 的记忆：对你的回忆 / 记得的事实（听闻），可手动添加、编辑与删除，写回 NPC 知识库 */
export function ProfileMemory({ pid, button }: { pid: string; button?: boolean }) {
  const { game } = useGame();
  const [open, setOpen] = useState(false);
  if (!game) return null;
  const k = kbOf(game, pid);
  const n = (k.playerMemory?.length ?? 0) + (k.selfMemory?.length ?? 0) + (k.heard?.length ?? 0);
  const name = game.npcs.find((x) => x.id === pid)?.name ?? "TA";
  const modal = open && <Modal panelClassName="ui-dialog-game" title={`${name} 的记忆`} onClose={() => setOpen(false)}><MemoryBody pid={pid} /></Modal>;
  if (button) return (
    <>
      <ActionTile icon={IconBook} title="TA 的记忆" sub={n ? `记得 ${n} 件事` : "还没有记住什么"} badge={n || undefined} onClick={() => setOpen(true)} />
      {modal}
    </>
  );
  return (
    <>
      <button onClick={() => setOpen(true)}
        className="mt-2.5 flex w-full items-center gap-3 rounded-2xl border border-line bg-paper-2/80 px-3.5 py-3 text-left shadow-[0_6px_18px_-14px_rgba(80,60,140,0.45)] transition hover:-translate-y-0.5 hover:border-coral">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[var(--coral)] to-[var(--gold)] text-white"><IconThought size="md" className="text-white" /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[13.5px] font-bold text-ink">TA 的记忆</span>
          <span className="block text-[11px] text-ink-soft">对你的回忆 · 记得的事实 · 可添加 / 编辑 / 删除</span>
        </span>
        <span className="shrink-0 rounded-full bg-coral/12 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-coral">{n} 条</span>
        <span className="text-[14px] text-coral">›</span>
      </button>
      {open && <Modal panelClassName="ui-dialog-game" title={`${name} 的记忆`} onClose={() => setOpen(false)}><MemoryBody pid={pid} /></Modal>}
    </>
  );
}

type MemKind = "playerMemory" | "selfMemory" | "heard";

function MemoryBody({ pid }: { pid: string }) {
  const { game, commitGame } = useGame();
  const [adding, setAdding] = useState<null | "playerMemory" | "selfMemory">(null);
  const [editing, setEditing] = useState<null | { kind: MemKind; index: number }>(null);
  const [draft, setDraft] = useState("");
  const [view, setView] = useState<"playerMemory" | "selfMemory">("playerMemory");
  if (!game) return null;
  const raw = kbOf(game, pid);
  // 旧存档兜底：记忆列表可能缺失
  const kb = { ...raw, playerMemory: raw.playerMemory ?? [], selfMemory: raw.selfMemory ?? [], heard: raw.heard ?? [] };
  const write = (key: MemKind, next: KbMem[]) => commitGame({ ...game, npcKb: { ...(game.npcKb ?? {}), [pid]: { ...kb, [key]: next } } });
  const cancelForm = () => { setDraft(""); setAdding(null); setEditing(null); };
  const save = () => {
    const t = draft.trim().slice(0, 160);
    if (!t) return;
    if (editing) {
      const src = kb[editing.kind];
      write(editing.kind, src.map((m, j) => (j === editing.index ? { ...m, text: t } : m)));
      cancelForm();
      return;
    }
    if (adding) {
      write(adding, [...kb[adding], { t: gameTimeLabel(game), text: t }]);
      cancelForm();
    }
  };
  // 合并为一块「记忆」：回忆 / 事实 两个页签共用一个添加入口；切换页签时结束编辑，添加态跟着页签走
  const tab = adding ?? view;
  const setTab = (k: "playerMemory" | "selfMemory") => {
    setView(k);
    if (editing) { setEditing(null); setDraft(""); }
    if (adding) setAdding(k);
  };
  const list = kb[tab];
  const extra = tab === "selfMemory" ? kb.heard : [];
  const TABS = [["playerMemory", "TA 对你的回忆", kb.playerMemory.length], ["selfMemory", "TA 记得的事实", kb.selfMemory.length + kb.heard.length]] as const;
  const startEdit = (kind: MemKind, index: number, text: string) => {
    setAdding(null);
    setEditing({ kind, index });
    setDraft(text);
  };
  const formOpen = !!adding || !!editing;
  const placeholder = editing
    ? "修改这条记忆…"
    : tab === "playerMemory"
      ? "写一件 TA 会记住的、和你有关的事…"
      : "写一条 TA 认定的事实…";
  return (
    <section>
      <div className="mb-2 flex gap-1.5">
        {TABS.map(([k, l, n]) => (
          <button key={k} onClick={() => setTab(k)} className={`flex-1 rounded-full border px-2 py-1 text-[12px] font-semibold transition ${tab === k ? "border-coral bg-coral/10 text-coral" : "border-line text-ink-soft"}`}>{l} · {n}</button>
        ))}
      </div>
      {formOpen && (
        <div className="mb-2 flex gap-1.5">
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === "Enter" && save()} maxLength={160} placeholder={placeholder} className="min-w-0 flex-1 rounded-lg border border-line bg-paper px-2.5 py-1.5 text-[12.5px] text-ink outline-none focus:border-coral" />
          <button onClick={save} disabled={!draft.trim()} className="shrink-0 rounded-lg bg-coral px-3 text-[12px] font-bold text-white disabled:opacity-40">{editing ? "保存修改" : "保存"}</button>
          <button onClick={cancelForm} className="shrink-0 rounded-lg border border-line px-2.5 text-[12px] text-ink-soft">取消</button>
        </div>
      )}
      {!formOpen && <button onClick={() => { setEditing(null); setAdding(tab); setDraft(""); }} className="mb-2.5 w-full rounded-xl border border-dashed border-coral/50 py-2 text-[12.5px] font-bold text-coral transition hover:bg-coral/5">＋ 手动添加一条</button>}
      {list.length + extra.length === 0 ? (
        <p className="py-4 text-center text-[12px] leading-relaxed text-ink-soft">暂无记录；相处、私聊后会自动记下，也可手动添加、编辑或删除。</p>
      ) : (
        <ul className="space-y-1">
          {list.map((m, i) => {
            const on = editing?.kind === tab && editing.index === i;
            return (
              <li key={i} className={`flex gap-2 text-[12.5px] leading-relaxed ${on ? "rounded-lg bg-coral/8 px-1.5 py-1 text-coral" : "text-ink/85"}`}>
                {/* 功能注释：时间戳强制 UI 圆体，避免中文数字走叙事衬线、阿拉伯数字走另一套字 */}
                <span className="shrink-0 font-sans text-[11px] tabular-nums text-ink-soft" style={{ fontFamily: "'Sarasa Gothic Rounded', 'Source Han Rounded SC', 'PingFang SC', 'Microsoft YaHei', sans-serif" }}>{m.t}</span>
                <span className="min-w-0 flex-1">{m.text}</span>
                <span className="flex shrink-0 items-start gap-0.5">
                  <button aria-label="编辑" title="编辑" onClick={() => startEdit(tab, i, m.text)} className="rounded p-0.5 text-ink-soft/55 transition hover:bg-coral/10 hover:text-coral"><IconPencil width={12} height={12} /></button>
                  <button aria-label="删除" title="删除" onClick={() => {
                    if (editing?.kind === tab) {
                      if (editing.index === i) cancelForm();
                      else if (editing.index > i) setEditing({ kind: tab, index: editing.index - 1 });
                    }
                    write(tab, list.filter((_, j) => j !== i));
                  }} className="rounded px-0.5 text-[14px] leading-none text-ink-soft/50 transition hover:bg-danger/10 hover:text-danger">×</button>
                </span>
              </li>
            );
          })}
          {extra.map((m, i) => {
            const on = editing?.kind === "heard" && editing.index === i;
            return (
              <li key={`h${i}`} className={`flex gap-2 text-[12.5px] leading-relaxed ${on ? "rounded-lg bg-coral/8 px-1.5 py-1 text-coral" : "text-ink-soft"}`}>
                <span className="shrink-0 text-[11px]">传闻</span>
                <span className="min-w-0 flex-1">{m.text}</span>
                <span className="flex shrink-0 items-start gap-0.5">
                  <button aria-label="编辑" title="编辑" onClick={() => startEdit("heard", i, m.text)} className="rounded p-0.5 text-ink-soft/55 transition hover:bg-coral/10 hover:text-coral"><IconPencil width={12} height={12} /></button>
                  <button aria-label="删除" title="删除" onClick={() => {
                    if (editing?.kind === "heard") {
                      if (editing.index === i) cancelForm();
                      else if (editing.index > i) setEditing({ kind: "heard", index: editing.index - 1 });
                    }
                    write("heard", extra.filter((_, j) => j !== i));
                  }} className="rounded px-0.5 text-[14px] leading-none text-ink-soft/50 transition hover:bg-danger/10 hover:text-danger">×</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/* 「与你 · X」深色标签 */
export const RelTag = ({ text }: { text?: string }) => (
  <span className="rounded-full bg-ink/80 px-2.5 py-0.5 text-[11px] font-semibold text-paper">与你 · {text || UNKNOWN}</span>
);

/* 统一履历时间线 */
export function ResumeTimeline({ items, empty = "履历尚未得知" }: { items: { year: number | string; title: string; detail?: string }[]; empty?: string }) {
  if (!items.length) return <p className="py-2 text-[12.5px] text-ink-soft/70">{empty}</p>;
  return (
    <ol className="relative space-y-2.5 py-2.5 pl-4 before:absolute before:bottom-3 before:left-[5px] before:top-3 before:w-px before:bg-line">
      {items.map((e, i) => (
        <li key={i} className="relative text-[12.5px] leading-relaxed">
          <span className="absolute -left-4 top-[5px] h-[11px] w-[11px] rounded-full border-2 border-paper-2 bg-gradient-to-br from-[var(--jade)] to-[var(--coral)]" />
          <span className="mr-2 font-semibold tabular-nums text-gold">{e.year}</span>
          <span className="font-bold text-ink">{e.title}</span>
          {e.detail && <span className="block text-ink/70">{e.detail}</span>}
        </li>
      ))}
    </ol>
  );
}

const STAT_TONE: Record<string, string> = { jade: "var(--jade)", coral: "var(--coral)", gold: "var(--gold)", danger: "var(--danger)" };
/* 情感值可调行：− / 滑杆 / + ，实时写回引擎或情感印象轴 */
export function StatEditor({ label, hint, tone, value, min, max, step = 5, onChange }: { label: string; hint?: string; tone: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  const accent = STAT_TONE[tone] ?? "var(--coral)";
  const clamp = (v: number) => Math.max(min, Math.min(max, v));
  const pct = ((value - min) / Math.max(1, max - min)) * 100;
  return (
    <div title={hint} className="flex items-center gap-2.5 py-1 text-[12.5px]">
      <span className="w-8 shrink-0 font-bold text-ink">{label}</span>
      <div className="relative h-4 min-w-0 flex-1">
        <div className="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 overflow-hidden rounded-full bg-line/60">
          <div className="h-full rounded-full" style={{ width: `${pct}%`, background: accent }} />
        </div>
        <span aria-hidden className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-[0_0_0_2px_currentColor]" style={{ left: `${pct}%`, color: accent }} />
        <input type="range" min={min} max={max} step={step} value={value} aria-label={label}
          onChange={(e) => onChange(clamp(Number(e.target.value)))}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </div>
      <span className="w-8 shrink-0 text-right font-bold tabular-nums" style={{ color: accent }}>{value}</span>
    </div>
  );
}


/* 人物资料分页签：资料 / 情感……选中色读皮肤 --coral，圆角读 --radius-ui */
export function ProfileTabs({ tabs, compact = false }: { tabs: { id: string; label: string; body: ReactNode }[]; compact?: boolean }) {
  const list = tabs.filter((t) => t.body);
  const [cur, setCur] = useState(list[0]?.id);
  const active = list.find((t) => t.id === cur) ?? list[0];
  return (
    <div>
      <div
        role="tablist"
        className={`sticky top-12 z-[5] flex gap-1 rounded-[var(--radius-ui)] border border-line bg-paper-2 shadow-[var(--shadow-ui)] ${compact ? "mb-2 p-0.5" : "mb-3 p-1"}`}
      >
        {list.map((t) => {
          const on = active?.id === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setCur(t.id)}
              className={`flex-1 rounded-[var(--radius-ui-sm)] font-bold tracking-wide transition ${compact ? "py-1 text-[12.5px]" : "py-1.5 text-[13px]"} ${
                on ? "bg-coral text-paper shadow-sm" : "text-ink hover:bg-ink/[0.04]"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>
      {active?.body}
    </div>
  );
}

/* 人物互动操作卡：图标 + 标题 + 一句说明，统一尺寸与配色（无 onClick 时为状态卡） */
type IconC = (p: { width?: number; height?: number; "aria-hidden"?: boolean }) => import("react").ReactNode;
const TILE_TONE = {
  ink: "bg-ink/[0.06] text-ink",
  coral: "bg-coral/12 text-coral",
  jade: "bg-jade/12 text-jade",
} as const;
export function ActionTile({ icon: I, title, sub, tone = "ink", badge, onClick, disabled }: {
  icon: IconC; title: string; sub?: string; tone?: keyof typeof TILE_TONE; badge?: number; onClick?: () => void; disabled?: boolean;
}) {
  const body = (
    <>
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${TILE_TONE[tone]}`}><I width={17} height={17} aria-hidden /></span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-bold text-ink">
          <span className="truncate">{title}</span>
          {badge != null && <span className="rounded-full bg-coral/12 px-1.5 text-[10.5px] tabular-nums text-coral">{badge}</span>}
        </span>
        {sub && <span className="mt-0.5 block truncate text-[11px] text-ink-soft">{sub}</span>}
      </span>
    </>
  );
  const cls = "flex min-h-[56px] w-full items-center gap-2.5 rounded-2xl border border-line bg-paper px-2.5 py-2 text-left";
  if (!onClick) return <div className={`${cls} bg-paper-2/60`}>{body}</div>;
  return (
    <button type="button" onClick={onClick} disabled={disabled}
      className={`${cls} transition hover:-translate-y-px hover:border-ink-soft/40 hover:shadow-sm active:translate-y-0 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:hover:shadow-none`}>
      {body}
    </button>
  );
}
