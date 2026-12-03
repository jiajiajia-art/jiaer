import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { splitStateRepair } from "../lib/liveStatus";
import { rulesOf } from "../game/engineRules";
import { useGame, useLive } from "../store/gameCtx";
import type { Npc, Segment, Thought, Turn } from "../lib/types";
import { Avatar, changeChipTone, groupTurnChanges, type TurnChangeGroupKey } from "./ui";
import { IconAlert, IconChevronDown, IconFlag, IconGift, IconPencil, IconRefresh, IconSend, IconSparkle, IconStar, IconThought, IconUndo, IconWallet } from "../lib/icons";
export { changeChipTone };
import { useConfirm } from "./EditorKit";
import { gameToast } from "../lib/gameToast";
import { EntityText, NarrationCueBar } from "./EntityText";
import { looksGarbled, looksLikeParseMess, looksTruncatedNarrative, repairSegments, proseToSegments } from "../lib/ai";
import { parseProseMarkup } from "../lib/proseMarkup";
import { sanitizeSystemTip } from "../lib/stepParse";
import { findNpc } from "../lib/npcIdentity";
import { stageNpcIdsFromTurn } from "../game/stageCast";
import { resolveSpeakerLabel, sameSpeakerLabel } from "../lib/speakerLabel";
import { openPerson } from "./NpcTab";
import { openCloudRecharge } from "../lib/cloudSaves";

export function useStoryScroll(gameId?: string) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const following = useRef(true);
  useEffect(() => { following.current = true; }, [gameId]);
  return {
    scrollRef,
    following,
    onScroll: (event: React.UIEvent<HTMLDivElement>) => {
      const el = event.currentTarget;
      following.current = el.scrollHeight - el.clientHeight - el.scrollTop <= 24;
    },
  };
}

/* 流式实时文本：单独订阅 LiveCtx，AI 逐帧吐字只重渲染这一小块，
 * 并让它自己把滚动容器滚到底，避免整页跟着刷新。 */
/** 功能注释：叠图旁白半透明底；小说内容卡用普通段落（plain）；对白仍走气泡 */
/** 功能注释：表白 / 成亲等弹窗行动的实时正文，不依赖主剧情滚动容器 */
export function StreamingBody() {
  const rawLive = useLive();
  const { game } = useGame();
  const { text: live } = splitStateRepair(rawLive);
  const status = /^（[^）\n]*…… \d+s）/.test(live);
  const segs = useMemo(() => (live && !status ? proseToSegments(live) : []), [live, status]);
  if (segs.length && game) {
    // 功能注释：流式中不做「解析脏/截断」整页拦截，避免半截回复误判成重新生成卡
    return <Segments segments={segs} npcs={game.npcs} playerAvatar={game.player.avatar} playerName={game.player.name} streaming />;
  }
  return (
    <p className="story-prose whitespace-pre-line leading-[1.85] text-ink-soft">
      {live || "正在演绎…"}
    </p>
  );
}

export function LiveNarration({ scrollRef, following, overlay, plain }: { scrollRef: RefObject<HTMLDivElement | null>; following: RefObject<boolean>; overlay?: boolean; plain?: boolean }) {
  const rawLive = useLive();
  const { game } = useGame();
  // 功能注释：状态补全中只是后台处理，不属于剧情；剥离标记后在正文下方单独提示（B-03）
  const { text: live, repairing } = splitStateRepair(rawLive);
  useEffect(() => {
    const el = scrollRef.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [rawLive, scrollRef, following]);
  // 阶段 / 构思提示原样显示；正文一边流式输出一边解析成旁白与对话框
  const status = /^（[^）\n]*…… \d+s）/.test(live);
  const segs = useMemo(() => (live && !status ? proseToSegments(live) : []), [live, status]);
  return (
    <div className="animate-pop">
      {repairing && !live ? null : segs.length && game ? (
        <Segments segments={segs} npcs={game.npcs} playerAvatar={game.player.avatar} playerName={game.player.name} overlay={overlay} plain={plain} streaming />
      ) : live ? (
        <p className={overlay
          ? "story-prose story-narration-panel rounded-xl px-3 py-2 leading-relaxed"
          : plain
            ? "story-prose whitespace-pre-line leading-[1.8] tracking-[0.02em] text-[color:var(--story-ink)]"
            : "story-prose border-l-2 border-jade/25 pl-3 leading-relaxed text-ink-soft"}>
          <EntityText text={live} />
        </p>
      ) : (
        <p className={`flex gap-1 ${overlay ? "story-narration-panel rounded-full px-3 py-1.5" : plain ? "text-jade" : "pl-3 text-jade"}`}>
          <span className="typing-dot">●</span>
          <span className="typing-dot" style={{ animationDelay: "0.2s" }}>●</span>
          <span className="typing-dot" style={{ animationDelay: "0.4s" }}>●</span>
        </p>
      )}
      {repairing ? (
        <p role="status" className={`scene-story-font mt-2 flex items-center gap-1.5 text-[12px] ${overlay ? "story-narration-panel w-fit rounded-full px-3 py-1.5" : "pl-3 text-jade"}`}>
          <span className="typing-dot">●</span>
          <span className="typing-dot" style={{ animationDelay: "0.2s" }}>●</span>
          <span className="typing-dot" style={{ animationDelay: "0.4s" }}>●</span>
          <span className="ml-1">正在生成选项…</span>
        </p>
      ) : null}
    </div>
  );
}

/* 依名字取一个稳定的柔和渐变，作头像占位底色 */
function SpeakerAvatar({ name, src }: { name: string; src?: string }) {
  /* 功能注释：对话头像默认圆角方；设置里选圆形才会被 data-avatar=circle 盖成圆 */
  const [failed, setFailed] = useState(false);
  if (src && !failed)
    return <img src={src} alt={name} onError={() => setFailed(true)} className="dlg-avatar h-7 w-7 shrink-0 rounded-[7px] object-cover object-top ring-1 ring-black/5" />;
  return (
    <span className="dlg-avatar flex h-7 w-7 shrink-0 items-center justify-center rounded-[7px] bg-coral/85 text-[11px] font-semibold text-white">
      {name.slice(0, 1)}
    </span>
  );
}

/** 功能注释：台词开头的（动作）单独提出来当舞台指示，正文更干净 */
function splitStageDir(text: string): { dir?: string; body: string } {
  const m = text.trim().match(/^([（(][^）)]{1,28}[）)])\s*([\s\S]+)$/);
  if (m?.[2]?.trim()) return { dir: m[1], body: m[2].trim() };
  return { body: text };
}

/* AI 输出异常（一大段连续汉字、无标点）时的拦截卡片：不把乱码渲染给玩家，
 * 直接引导重新生成。regenerate 会用上一回合的输入原样重跑。 */
function GarbleNotice() {
  const { regenerate, busy } = useGame();
  return (
    <div className="flex flex-col items-start gap-2 rounded-2xl border border-danger/30 bg-danger/[0.06] px-3.5 py-3">
      <p className="text-[13px] font-semibold text-danger">AI 输出异常，请点击重新生成</p>
      <p className="text-[12px] leading-relaxed text-ink-soft">这段回复解析异常（疑似乱码），已为你拦截。点下方按钮用同样的行动重新生成。</p>
      <button
        onClick={() => regenerate()}
        disabled={busy}
        className="mt-0.5 flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#a68bec] to-[#e2a6d6] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        <IconRefresh width={14} height={14} /> {busy ? "重新生成中…" : "重新生成"}
      </button>
    </div>
  );
}

/* 解析正文里的数值变化：
 * · 括号 / 方括号：「（仪态 +4、压力 -4）」「【交通费 ¥42】」
 * · 裸露增量：「康健 +2」「压力-4」「行动点 −1」（不再当面板泄露剥掉）
 * 拆成彩色小标签：增益绿、损失红（压力等反向），金钱金色，数值灰底。 */
const DELTA_GROUP = /[（(【\[]([^（）()】\[]*?(?:\d|¥)[^（）()】\]]*)[）)】\]]/g;
const BARE_DELTA = /([\u4e00-\u9fffA-Za-z]{1,12}?)\s*(?:值|度|分)?\s*([+＋\-−－])\s*(¥?)(\d{1,4}(?:\.\d+)?%?)(?![万千百元块岁年月日号点时分秒周天楼层])/g;
const DELTA_ITEM = /^(.*?)\s*([+\-−＋－])\s*(¥?)\s*(\d+(?:\.\d+)?%?)$/;
const VALUE_ITEM = /^(.*?)\s*(¥?)\s*(\d+(?:\.\d+)?%?)\s*(元|点|次|天|小时|分钟)?$/;
const INVERTED = /压力|疲劳|负面|黑料|焦虑|费|花费|支出|消耗/;
const MONEY = /¥|金钱|存款|钱|收入|片酬|工资|银两|余额|资金/;
const chip = "mx-0.5 inline-flex items-center gap-1 whitespace-nowrap rounded-md px-1.5 py-px text-[0.88em] font-semibold not-italic";
function DeltaChip({ item }: { item: string }) {
  const t = item.trim();
  const d = t.match(DELTA_ITEM);
  if (d) {
    const [, label, sign, yen, num] = d;
    const up = sign === "+" || sign === "＋";
    const good = INVERTED.test(label) ? !up : up;
    const tone = good ? "bg-jade/12 text-jade" : "bg-danger/12 text-danger";
    return <span className={`${chip} ${tone}`}>{label}<b>{up ? "+" : "−"}{yen}{num}</b></span>;
  }
  const v = t.match(VALUE_ITEM);
  if (v) {
    const [, label, yen, num, unit] = v;
    const money = !!yen || MONEY.test(label);
    const tone = money ? "bg-gold/15 text-gold" : "bg-ink/[0.06] text-ink";
    return <span className={`${chip} ${tone}`}>{label}<b>{yen}{num}{unit ?? ""}</b></span>;
  }
  return <span className={`${chip} bg-coral/12 text-coral font-medium`}>{t}</span>;
}
function chipsFromGroup(inner: string, key: string) {
  const items = inner.split(/[、，,；;·•|｜]/).filter((x) => x.trim());
  if (!items.some((x) => DELTA_ITEM.test(x.trim()) || VALUE_ITEM.test(x.trim()))) return null;
  return <span key={key} className="inline">{items.map((it, i) => <DeltaChip key={i} item={it} />)}</span>;
}
/** 功能注释：先吃括号组，再把裸露「属性 ±N」提成标签 */
function StatText({ text }: { text: string }) {
  type Piece = { start: number; end: number; node: ReactNode };
  const marks: Piece[] = [];
  for (const m of text.matchAll(DELTA_GROUP)) {
    const node = chipsFromGroup(m[1], `g${m.index}`);
    if (node) marks.push({ start: m.index!, end: m.index! + m[0].length, node });
  }
  const covered = (i: number) => marks.some((p) => i >= p.start && i < p.end);
  for (const m of text.matchAll(BARE_DELTA)) {
    if (covered(m.index!)) continue;
    const label = m[1];
    // 功能注释：楼层/日期口语别误伤（「3楼」「周一」已由后顾断言挡住；这里再挡纯方位词）
    if (/^(?:第|楼|层|号|点|分|秒)$/.test(label)) continue;
    const sign = m[2] === "+" || m[2] === "＋" ? "+" : "−";
    const item = `${label} ${sign}${m[3]}${m[4]}`;
    marks.push({
      start: m.index!,
      end: m.index! + m[0].length,
      node: <DeltaChip key={`b${m.index}`} item={item} />,
    });
  }
  if (!marks.length) return <EntityText text={text} />;
  marks.sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let last = 0;
  for (const p of marks) {
    if (p.start < last) continue;
    if (p.start > last) out.push(<EntityText key={last} text={text.slice(last, p.start)} />);
    out.push(p.node);
    last = p.end;
  }
  if (last < text.length) out.push(<EntityText key={last} text={text.slice(last)} />);
  return <>{out}</>;
}

/* 单条剧情片段的呈现：旁白（左竖线斜体）/ 系统日志（终端风格居中）/ 人物对话（头像+气泡）。
 * tightTop 用于让连续的系统日志相互收紧。 */
/* 旁白内联标记：
 * '…' / 「…」→ 物品高亮；"…" / “…”→ 对话（结束后换行）；*…*→ 动作/心理斜体；其余→叙述。
 * 段落空行保留；动作不单独成行。 */
function ProseWithSpeech({ text }: { text: string }) {
  const paras = useMemo(() => parseProseMarkup(text), [text]);
  if (!paras.length) return <StatText text={text} />;
  return (
    <>
      {paras.map((tokens, pi) => (
        <span key={pi} className="story-para">
          {pi > 0 ? <><br /><br /></> : null}
          {tokens.map((t, ti) => {
            const key = `${pi}-${ti}`;
            const body =
              t.kind === "item" ? <span className="story-item"><EntityText text={t.text} /></span>
              : t.kind === "dialogue" ? <span className="story-speech"><EntityText text={t.text} /></span>
              : t.kind === "action" ? <em className="story-em">{t.text}</em>
              : <StatText text={t.text} />;
            return t.breakAfter
              ? <span key={key}>{body}<br /></span>
              : <span key={key}>{body}</span>;
          })}
        </span>
      ))}
    </>
  );
}

/* 台词气泡内的动作：（…）/(…)/*…* 抽出来弱化显示，台词本体更突出 */
const ACTION_RE = /(（[^（）]*）|\([^()]*\)|\*[^*]+\*)/g;
export function SpeechWithActions({ text }: { text: string }) {
  const parts = text.split(ACTION_RE).filter(Boolean);
  return (
    <>
      {parts.map((p, i) =>
        /^[（(*]/.test(p)
          ? <span key={i} className="story-action dlg-stage-dir text-[0.9em] text-ink-soft">{p.replace(/^\*|\*$/g, "")}</span>
          : <EntityText key={i} text={p} />,
      )}
    </>
  );
}

function SegmentView({ s, npcs, tightTop, cont, player, overlay, plain }: {
  s: Segment; npcs: Npc[]; tightTop?: boolean; cont?: boolean; player?: { name: string; avatar: string }; overlay?: boolean; plain?: boolean;
}) {
  // 功能注释：叠图半透明底；小说内容卡=普通段落；其它纸面旁白保留竖线装饰
  // 功能注释：旁白字号跟设置 --story-font-size / dialogDiy，禁止写死 text-[Npx]；中文不斜体
  // 功能注释：方括号实体 / 括号数值解析到正文下方，分色展示
  if (s.kind === "narration") return overlay ? (
    <div className="space-y-1.5">
      <p className="story-prose story-narration-panel rounded-xl px-3 py-2 leading-[1.85] tracking-[0.015em]"><ProseWithSpeech text={s.text} /></p>
      <NarrationCueBar text={s.text} className="px-0.5" />
    </div>
  ) : plain ? (
    <p className="story-prose whitespace-pre-line leading-[1.8] tracking-[0.02em] text-[color:var(--story-ink)]">
      <ProseWithSpeech text={s.text} />
      <NarrationCueBar text={s.text} className="px-0.5" />
    </p>
  ) : (
    <div className="space-y-1.5">
      <p className="story-prose relative pl-3 leading-[1.85] tracking-[0.015em] text-ink/88 before:pointer-events-none before:absolute before:left-0 before:top-2 before:bottom-2 before:w-[2px] before:rounded-full before:bg-gradient-to-b before:from-jade/35 before:via-coral/25 before:to-transparent">
        <ProseWithSpeech text={s.text} />
      </p>
      <NarrationCueBar text={s.text} className="pl-3" />
    </div>
  );
  if (s.kind === "system")
    return (
      plain ? (
        <aside className="rounded-xl border border-line bg-paper-2 px-3 py-2 text-[13px] leading-relaxed text-ink whitespace-pre-line [overflow-wrap:anywhere]">
          <StatText text={s.text} />
        </aside>
      ) : (
      <div className={`flex items-center justify-center gap-2.5 text-gold/80 ${tightTop ? "-mt-2" : ""}`}>
        <span className="h-px w-6 shrink-0 bg-gradient-to-r from-transparent to-gold/30" aria-hidden />
        <span className="text-center text-[12px] font-mono leading-snug tracking-wide">
          <StatText text={s.text} />
        </span>
        <span className="h-px w-6 shrink-0 bg-gradient-to-l from-transparent to-gold/30" aria-hidden />
      </div>
      )
    );
  // 人物对话：头像 + 淡名字 + 干净气泡；主角靠右。少装饰，避免叠景上显得花。
  // cont=同一人连续发言：省略头像与名字
  const who = resolveSpeakerLabel(s.speaker, npcs, player?.name);
  const me = who.me;
  const npc = me ? undefined : who.npc;
  const showName = who.label;
  const { dir, body } = splitStageDir(s.text);
  const npcBubble = plain
    ? "dlg-bubble relative w-fit max-w-full rounded-[var(--radius-ui)] rounded-tl-[5px] border border-line/70 bg-paper px-4 py-2.5 text-[15px] leading-[1.75] text-ink shadow-[0_5px_14px_-10px_var(--coral)]"
    : "dlg-bubble relative w-fit max-w-full rounded-xl border border-white/30 bg-paper/92 px-2.5 py-1.5 text-[14.5px] leading-[1.55] text-ink shadow-[0_5px_14px_-12px_rgba(30,20,40,0.35)] backdrop-blur-[2px]";
  const meBubble = plain
    ? "dlg-bubble-me max-w-[82%] rounded-xl bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-2.5 py-1.5 text-[14.5px] leading-[1.55] text-white shadow-[0_4px_12px_-10px_rgba(40,30,40,0.35)]"
    : "dlg-bubble-me max-w-[84%] rounded-xl bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-2.5 py-1.5 text-[14.5px] leading-[1.55] text-white shadow-sm";
  const speechBody = (
    <>
      {dir ? <p className="dlg-stage-dir mb-0.5 text-[11.5px] leading-snug text-ink-soft">{dir}</p> : null}
      <SpeechWithActions text={body} />
    </>
  );
  // 功能注释：名字已由 resolveSpeakerLabel 定稿，不必再跑 EntityText 巨型正则；有档案则可点开
  const nameLabel = !cont ? (
    <p className="dlg-name px-0.5 text-[11px] leading-none text-ink-soft">
      {npc ? (
        <button
          type="button"
          onClick={() => openPerson(npc.id)}
          className="entity-token inline appearance-none border-0 bg-transparent p-0 font-[inherit] text-[inherit] outline-none transition hover:brightness-110"
          style={{ color: "var(--char)" }}
        >
          {showName}
        </button>
      ) : showName}
    </p>
  ) : null;
  if (me)
    return (
      <div className={`dlg-line flex items-end justify-end gap-2.5 ${cont ? "dlg-line--cont -mt-2" : ""}`}>
        <div className="flex min-w-0 max-w-[86%] flex-col items-end gap-1">
          {nameLabel}
          <div className={meBubble}>{speechBody}</div>
        </div>
        {cont ? <span className="w-7 shrink-0" /> : <SpeakerAvatar name={showName} src={player!.avatar || undefined} />}
      </div>
    );
  return (
    <div className={`dlg-line ${cont ? "dlg-line--cont -mt-2" : ""}`}>
      <div className="flex items-start gap-2.5">
        {cont ? <span className="w-7 shrink-0" /> : <SpeakerAvatar name={showName} src={npc?.avatar || undefined} />}
        <div className="flex min-w-0 max-w-[86%] flex-col items-start gap-1">
          {nameLabel}
          <div className={npcBubble}>{speechBody}</div>
        </div>
      </div>
    </div>
  );
}

/* 回合末尾的「心事」：直接展开显示在场角色没说出口的话（不再折叠） */
export function Thoughts({ thoughts, npcs }: { thoughts?: Thought[]; npcs: Npc[] }) {
  if (!thoughts?.length) return null;
  return (
    <div className="mt-2.5">
      <p className="flex items-center gap-1.5 text-[11.5px] font-bold text-coral">
        <IconThought size={14} /> 心事
      </p>
      <ul className="mt-1.5 space-y-1.5">
        {thoughts.map((t, i) => {
          const n = npcs.find((x) => x.name === t.name);
          return (
            <li key={i} className="flex items-start gap-2 rounded-xl bg-coral/[0.06] px-2.5 py-2">
              <Avatar src={n?.avatar ?? ""} name={t.name} size={26} square />
              <p className="story-thought min-w-0 flex-1 text-[12.5px] leading-relaxed text-ink/85">
                {/* 功能注释：心事不用斜体，中文斜体会掉成系统黑体；跟游戏字体 */}
                <b className="mr-1 text-coral">{t.name}</b><span className="not-italic">{t.text}</span>
              </p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** 功能注释：结算条展示文案——物品去掉「获得物品：」前缀，人物好感保留人名 */
function settleLabel(raw: string, group: TurnChangeGroupKey): string {
  const s = raw.trim();
  if (group === "item") {
    return s.replace(/^获得物品\s*[:：]?\s*/, "").replace(/^失去物品\s*[:：]?\s*/, "失去 ").replace(/^获得「/, "「").trim() || s;
  }
  return s;
}

/** 功能注释：本回合结算——清透线框 + 线性图标，主线 / 支线 / 弹窗共用 */
export function ChangeChips({ changes }: { changes?: string[] | null }) {
  const list = (changes ?? []).map((c) => String(c ?? "").trim()).filter(Boolean);
  const groups = groupTurnChanges(list);
  if (!groups.length) return null;
  return (
    <div
      className="mt-2.5 rounded-xl border border-line/45 bg-paper/35 px-3 py-2 backdrop-blur-[6px]"
      role="region"
      aria-label="本回合结算"
    >
      <div className="mb-1.5 flex items-center gap-1.5 text-ink-soft/90">
        <IconFlag width={12} height={12} className="shrink-0 opacity-70" strokeWidth={1.6} aria-hidden />
        <span className="text-[11px] font-semibold tracking-[0.14em]">本回合结算</span>
      </div>
      <div className="space-y-1.5">
        {groups.map((g) => (
          <div key={g.key} className="flex items-start gap-2" role="list" aria-label={g.label}>
            <span className="w-8 shrink-0 pt-1 text-[10.5px] font-medium leading-none text-ink-soft/80">{g.label}</span>
            <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
              {g.items.map((c, i) => {
                const tone = changeChipTone(c);
                const label = settleLabel(c, g.key);
                const itemGain = g.key === "item" && /获得/.test(c);
                return (
                  <span
                    key={`${g.key}-${c}-${i}`}
                    role="listitem"
                    title={c}
                    className={`inline-flex max-w-full items-center gap-1 rounded-md border bg-transparent px-2 py-0.5 text-[11.5px] font-medium leading-snug ${
                      tone === "coral" ? "border-coral/35 text-coral"
                        : tone === "danger" ? "border-danger/35 text-danger"
                          : tone === "gold" ? "border-gold/40 text-[color:var(--gold)]"
                            : "border-jade/35 text-jade-deep"
                    }`}
                  >
                    {itemGain ? <IconGift width={11} height={11} className="shrink-0 opacity-75" strokeWidth={1.6} aria-hidden /> : null}
                    <span className="min-w-0 truncate">{label}</span>
                  </span>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** AI 请求失败提示条：右侧「重新生成」从失败前快照原样重跑（不重复扣点、不重复插入玩家气泡） */
/** 本段出场人物：台词 / 正文点名 /「结识·初遇」，点按查看人物资料 */
export function CastRow({ segments: raw, changes = [], npcs, onOpen }: { segments: Segment[]; changes?: string[]; npcs: Npc[]; onOpen?: () => void }) {
  // 功能注释：出场人物只读说话人，轻量清洗即可，避免再走完整 repair 链
  const segments = useMemo(() => repairSegments(raw), [raw]);
  const fromText = stageNpcIdsFromTurn(segments, npcs).map((id) => npcs.find((n) => n.id === id)).filter(Boolean) as Npc[];
  const fromChanges = changes.map((c) => /^(?:结识|初遇) (.+)$/.exec(c)?.[1]).filter(Boolean).map((n) => findNpc(npcs, n, n)).filter(Boolean) as Npc[];
  const seen = new Set<string>();
  const cast = [...fromText, ...fromChanges].filter((n) => !seen.has(n.id) && !!seen.add(n.id));
  if (!cast.length) return null;
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-[11px] text-ink-soft">出场人物</span>
      {cast.map((n) => (
        <button key={n.id} type="button" onClick={() => { onOpen?.(); openPerson(n.id); }} className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-1 py-0.5 pr-2.5 text-[12px] text-ink transition hover:border-jade">
          <Avatar name={n.name} src={n.avatar || undefined} size={20} editable={false} />
          {n.name}
          {(changes.includes(`结识 ${n.name}`) || changes.includes(`初遇 ${n.name}`)) && <span className="text-[10px] text-coral">新</span>}
          <span className="text-ink-soft">›</span>
        </button>
      ))}
    </div>
  );
}

/** 功能注释：连续相同错误只留最后一条，避免「织梦豆不足」叠三张 */
export function sameTurnError(
  a?: { title: string; text: string } | null,
  b?: { title: string; text: string } | null,
): boolean {
  return !!a && !!b && a.title === b.title && a.text === b.text;
}

export function ErrorBanner({ error }: { error: { title: string; text: string } }) {
  const { regenerate, busy } = useGame();
  const blob = `${error.title}\n${error.text}`;
  const beanShort = /织梦豆|积分不足|额度不足/.test(blob);
  const loginNeed = /重新登录|登录状态/.test(blob);
  // 功能注释：解析失败做成完整小对话框（头/文/底栏按钮），不占大块留白
  const parseFail = /解析|状态块|状态没|剧情没|剧情重复/.test(blob);
  if (parseFail) {
    return (
      <div
        role="alert"
        className="scene-story-font story-error-dialog overflow-hidden rounded-[var(--radius-ui-lg)] border border-line/80 bg-paper shadow-[0_8px_22px_-16px_rgba(60,30,40,0.45)]"
      >
        <div className="flex items-start gap-2.5 px-3 pb-0.5 pt-2.5">
          <span
            className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-coral/12 text-coral ring-1 ring-coral/18"
            aria-hidden
          >
            <IconAlert width={15} height={15} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[13px] font-semibold leading-snug tracking-wide text-ink">{error.title}</p>
            <p className="mt-1 text-[12px] leading-snug text-ink-soft">{error.text}</p>
          </div>
        </div>
        <div className="mt-2 border-t border-line/70 bg-paper-2/55 px-3 py-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => regenerate()}
            className="diy-btn inline-flex w-full items-center justify-center gap-1 rounded-full border border-transparent bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-2.5 py-1.5 text-[12px] font-semibold text-white shadow-[0_6px_14px_-12px_color-mix(in_srgb,var(--coral)_50%,transparent)] transition hover:brightness-110 disabled:opacity-50"
          >
            <IconRefresh width={12} height={12} aria-hidden />
            {busy ? "重新生成中…" : loginNeed ? "登录后重试" : "重新生成"}
          </button>
        </div>
      </div>
    );
  }
  return (
    <div
      role="alert"
      className={`scene-story-font rounded-[var(--radius-ui)] border px-3 py-2.5 ${
        beanShort ? "border-coral/25 bg-coral/[0.06]" : "border-line/70 bg-paper-2/70"
      }`}
    >
      <div className="flex items-center gap-2.5">
        <span
          className={`grid h-8 w-8 shrink-0 place-items-center rounded-xl ${
            beanShort ? "bg-coral/15 text-coral" : "bg-jade/12 text-jade"
          }`}
          aria-hidden
        >
          {beanShort ? <IconWallet width={15} height={15} /> : <IconAlert width={15} height={15} />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold leading-tight text-ink">{error.title}</p>
          <p className="mt-0.5 text-[11.5px] leading-snug text-ink-soft">{error.text}</p>
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5 pl-[42px]">
        {beanShort ? (
          <>
            <button
              type="button"
              onClick={() => openCloudRecharge("diamonds")}
              className="diy-btn inline-flex items-center gap-1 rounded-full border border-transparent bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-2.5 py-1 text-[12px] font-bold text-white transition hover:brightness-110"
            >
              去充值
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => regenerate()}
              className="inline-flex items-center gap-1 rounded-full border border-line/80 bg-paper px-2.5 py-1 text-[12px] font-semibold text-ink-soft transition hover:border-jade/40 hover:text-jade disabled:opacity-50"
            >
              <IconRefresh width={12} height={12} aria-hidden />
              {busy ? "重试中…" : "重试"}
            </button>
          </>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => regenerate()}
            className="diy-btn inline-flex items-center gap-1 rounded-full border border-transparent bg-gradient-to-r from-[var(--jade)] to-[var(--coral)] px-2.5 py-1 text-[12px] font-bold text-white transition hover:brightness-110 disabled:opacity-50"
          >
            <IconRefresh width={12} height={12} aria-hidden />
            {busy ? "重新生成中…" : loginNeed ? "登录后重试" : "重新生成"}
          </button>
        )}
      </div>
    </div>
  );
}

/** 功能注释：正文可收藏进剧情志；有快照的 AI 回合可回溯，最新回合还可重新生成。 */
export function TurnActions({ turnId, latest }: { turnId: string; latest: boolean }) {
  const { game, snapIds, rerollTurn, rewindTo, favStoryTurn, busy } = useGame();
  const [confirm, confirmEl] = useConfirm();
  const turn = game?.story.find((t) => t.id === turnId);
  const canFav = !!turn && turn.role === "ai" && !turn.error && turn.segments.some((s) => s.text?.trim());
  const faved = !!(game?.journal ?? []).some((e) => e.srcId === `story:${turnId}`);
  const hasSnap = snapIds.includes(turnId);
  if (busy || (!canFav && !hasSnap)) return null;
  const btn = "inline-flex items-center gap-1 rounded-full border border-line/70 bg-paper/70 px-2.5 py-1 text-[11.5px] font-semibold text-ink-soft transition hover:border-jade/50 hover:text-jade";
  const favBtn = faved
    ? "inline-flex items-center gap-1 rounded-full border border-gold/45 bg-gold/10 px-2.5 py-1 text-[11.5px] font-semibold text-gold transition hover:border-gold/70"
    : btn;
  return (
    <div className="mt-1.5 flex flex-wrap justify-end gap-1.5">
      {confirmEl}
      {canFav && (
        <button
          type="button"
          className={favBtn}
          onClick={() => {
            const on = favStoryTurn(turnId);
            gameToast(on ? "已收藏到剧情志" : "已取消收藏", on ? "fav" : "off");
          }}
        >
          <IconStar width={12} height={12} aria-hidden />
          {faved ? "已收藏" : "收藏"}
        </button>
      )}
      {hasSnap && (
        <button
          type="button"
          className={btn}
          onClick={async () => {
            if (await confirm("回溯到这一回合？之后的剧情、数值、地点、记忆和任务进度都会撤销，且无法恢复。想保留当前进度请先手动存档。", { ok: "确认" })) rewindTo(turnId);
          }}
        >
          <IconUndo width={12} height={12} aria-hidden />
          回溯
        </button>
      )}
      {hasSnap && latest && (
        <button
          type="button"
          className={btn}
          onClick={async () => {
            if (await confirm("重新生成这一回合？当前这版剧情及其带来的数值、地点、记忆变化都会撤销，用同样的行动再写一版。", { danger: false })) rerollTurn(turnId);
          }}
        >
          <IconRefresh width={12} height={12} aria-hidden />
          重新生成
        </button>
      )}
    </div>
  );
}

export { SpeakerAvatar };
/** 功能注释：连续发言按解析后的全名判断，别名与档案名算同一人 */
const sameSpeaker = (a: Segment | undefined, b: Segment | undefined, npcs: Npc[], playerName: string) =>
  a?.kind === "dialogue" && b?.kind === "dialogue" && sameSpeakerLabel(a.speaker, b.speaker, npcs, playerName);

function readingSegments(segments: Segment[]): Segment[] {
  const seen = new Set<string>();
  return segments.flatMap((segment): Segment[] => {
    if (segment.kind !== "system" && !(segment.kind === "dialogue" && /^系统\s*[·•・：:]\s*\S/.test(segment.speaker))) {
      return [segment];
    }
    const raw = segment.kind === "dialogue"
      ? `【${segment.speaker.replace(/^系统\s*[·•・：:]\s*/, "").trim()}】 ${segment.text}`
      : segment.text;
    // 功能注释：旧回合里粘上的「第 N 周 · 素人期」局势回声，阅读时一并剥掉
    const text = sanitizeSystemTip(raw);
    if (!text) return [];
    const key = text.replace(/\s+/g, "");
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ kind: "system", text }];
  });
}

export function Segments({ segments: raw, npcs, playerAvatar, playerName, overlay, plain, streaming }: {
  segments: Segment[]; npcs: Npc[]; playerAvatar: string; playerName: string; overlay?: boolean; plain?: boolean;
  /** 功能注释：流式预览——跳过脏检整页卡，且用轻量 repair，避免半截回复误报 */
  streaming?: boolean;
}) {
  const segments = useMemo(
    () => repairSegments(plain ? readingSegments(raw) : raw),
    [raw, plain],
  );
  // 乱码 / 截断 / 选项混进正文：结算后拦截；流式中只挡极端乱码，避免「重新生成」卡抢戏
  const joined = useMemo(() => segments.map((s) => s.text).join("\n"), [segments]);
  if (looksGarbled(joined)) return <GarbleNotice />;
  if (!streaming && looksLikeParseMess(joined)) return <ParseMessNotice />;
  if (!streaming && looksTruncatedNarrative(joined)) return <TruncatedNotice />;
  return (
    <div className={plain ? "space-y-3" : "space-y-2.5"}>
      {segments.map((s, i) => (
        <SegmentView key={i} s={s} npcs={npcs} tightTop={segments[i - 1]?.kind === "system"} cont={sameSpeaker(segments[i - 1], s, npcs, playerName)} player={{ name: playerName, avatar: playerAvatar }} overlay={overlay} plain={plain} />
      ))}
    </div>
  );
}

function TruncatedNotice() {
  const { regenerate, busy } = useGame();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl border border-gold/35 bg-gold/[0.08] px-3.5 py-3">
      <p className="text-[13px] font-semibold text-gold">剧情生成可能被截断</p>
      <p className="text-[12px] leading-relaxed text-ink-soft">这回合的正文没有完整结束，可能还没生成完选项。你可以重新生成这一回合。</p>
      <button type="button" onClick={() => regenerate()} disabled={busy} className="rounded-lg bg-gold px-3.5 py-1.5 text-[12.5px] font-semibold text-white disabled:opacity-50">
        {busy ? "重新生成中…" : "重新生成"}
      </button>
    </div>
  );
}

/** 功能注释：选项 / JSON 漏进旁白时的醒目提醒——解析脏了也要让玩家知道，而不是当正常剧情读 */
function ParseMessNotice() {
  const { regenerate, busy } = useGame();
  return (
    <div role="alert" className="flex flex-col items-start gap-2 rounded-2xl border border-danger/35 bg-danger/[0.07] px-3.5 py-3">
      <p className="text-[13px] font-semibold text-danger">本回合解析异常</p>
      <p className="text-[12px] leading-relaxed text-ink-soft">
        正文里混进了选项列表或未读完的状态数据，已为你拦截。请点下方「重新生成」，用同样的行动再写一版。
      </p>
      <button
        type="button"
        onClick={() => regenerate()}
        disabled={busy}
        className="mt-0.5 flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#a68bec] to-[#e2a6d6] px-3.5 py-1.5 text-[12.5px] font-semibold text-white transition hover:brightness-110 disabled:opacity-50"
      >
        <IconRefresh width={14} height={14} /> {busy ? "重新生成中…" : "重新生成"}
      </button>
    </div>
  );
}

/* 把一段旁白拆成「一句一句」的节拍：以中文/英文句末标点断句，保留标点。 */
function splitSentences(text: string): string[] {
  // 引号内不断句：先把「…」整体当作不可拆的块，避免一句台词被切到两拍、前半句失去引号而被误判为动作
  const out: string[] = [];
  const merged: string[] = [];
  let depth = 0;
  for (const piece of splitRaw(text)) {
    if (depth > 0 && merged.length) merged[merged.length - 1] += piece;
    else merged.push(piece);
    for (const ch of piece) {
      if ("「“『".includes(ch)) depth++;
      else if ("」”』".includes(ch)) depth = Math.max(0, depth - 1);
    }
  }
  out.push(...merged);
  return out.length ? out : [text];
}
function splitRaw(text: string): string[] {
  const out: string[] = [];
  const re = /[^。！？…!?\n]*(?:[。！？…!?]+[」』”）\)]?|\n|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const piece = m[0].trim();
    if (piece) out.push(piece);
    if (m.index === re.lastIndex) re.lastIndex++; // 防空匹配死循环
  }
  return out.length ? out : [text];
}

/* 把片段展开为「节拍」：对话/系统各占一拍，旁白按句拆成多拍——
 * 用于传统文字游戏式的「一句一句」逐拍显示。 */
function toBeats(segments: Segment[]): Segment[] {
  // 功能注释：PacedSegments 入参通常已是展示用段落，此处不再二次 repair，避免长回合重复清洗
  const beats: Segment[] = [];
  for (const s of segments) {
    if (s.kind === "narration") {
      for (const sent of splitSentences(s.text)) beats.push({ kind: "narration", text: sent });
    } else {
      beats.push(s);
    }
  }
  return beats;
}

/* 传统文字游戏式的分句逐拍显示：本回合的旁白与台词一拍一拍地出现，
 * 玩家轻触「继续」推进；全部读完后回调 onComplete，让下方选项浮现。 */
export function PacedSegments({
  segments,
  npcs,
  playerAvatar,
  playerName,
  onAdvance,
  onComplete,
}: {
  segments: Segment[];
  npcs: Npc[];
  playerAvatar: string;
  playerName: string;
  onAdvance?: () => void;
  onComplete?: () => void;
}) {
  const cleaned = useMemo(() => repairSegments(segments), [segments]);
  const joined = cleaned.map((s) => s.text).join("\n");
  const beats = useMemo(() => toBeats(cleaned), [cleaned]);
  const [revealed, setRevealed] = useState(1);
  const doneRef = useRef(false);

  // 换了一回合（beats 变化）就从头开始逐拍显示
  useEffect(() => {
    setRevealed(1);
    doneRef.current = false;
  }, [beats]);

  const total = beats.length;
  const complete = revealed >= total;

  useEffect(() => {
    if (complete && !doneRef.current) {
      doneRef.current = true;
      onComplete?.();
    }
  }, [complete, onComplete]);

  if (looksGarbled(joined)) return <GarbleNotice />;

  const advance = () => {
    if (revealed < total) {
      setRevealed((r) => Math.min(r + 1, total));
      onAdvance?.();
    }
  };

  return (
    <div className="space-y-3">
      {beats.slice(0, revealed).map((s, i) => (
        <div key={i} className={i === revealed - 1 && revealed > 1 ? "animate-pop" : ""}>
          <SegmentView s={s} npcs={npcs} tightTop={beats[i - 1]?.kind === "system"} cont={sameSpeaker(beats[i - 1], s, npcs, playerName)} player={{ name: playerName, avatar: playerAvatar }} />
        </div>
      ))}
      {!complete && (
        <button
          onClick={advance}
          className="group flex w-full items-center justify-center gap-2 py-1.5 text-jade transition"
          aria-label="继续"
        >
          <span className="h-px w-8 bg-gradient-to-r from-transparent to-jade/30" aria-hidden />
          <span className="inline-flex animate-pulse items-center gap-0.5 text-[12px] font-medium tracking-[0.25em]">轻触继续 <IconChevronDown size={12} /></span>
          <span className="h-px w-8 bg-gradient-to-l from-transparent to-jade/30" aria-hidden />
        </button>
      )}
    </div>
  );
}

export default function StoryTab() {
  const { game, busy, submit } = useGame();
  const freeInput = rulesOf(game).interact.freeInput;
  const [input, setInput] = useState("");
  const [custom, setCustom] = useState(false);
  const { scrollRef, following, onScroll } = useStoryScroll(game?.id);

  useEffect(() => {
    const el = scrollRef.current;
    if (el && following.current) el.scrollTop = el.scrollHeight;
  }, [game?.id, game?.story.length, busy, scrollRef, following]);

  if (!game) return null;
  const lastAiId = [...game.story].reverse().find((t) => t.role === "ai" && !t.error)?.id;

  const send = (text: string) => {
    if (!text.trim() || busy) return;
    setInput("");
    setCustom(false);
    void submit(text.trim());
  };

  return (
    <div className="flex h-full flex-col">
      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto px-4 py-5">
        <div className="mx-auto max-w-2xl space-y-6">
          {game.story.length === 0 && !busy && (
            null
          )}
          {game.story.map((t, idx) => {
            if (t.role === "player")
              return (
                <div key={t.id} className="flex items-end justify-end gap-2 animate-pop">
                  <div className="max-w-[82%] rounded-2xl rounded-br-md bg-gradient-to-br from-jade to-jade-deep px-3.5 py-2 text-[14px] leading-relaxed text-white shadow-[0_4px_16px_-8px_var(--dream-glow,rgba(0,0,0,0.2))]">
                    {t.segments.map((s) => (s.kind === "narration" ? s.text : "")).join("")}
                  </div>
                  <SpeakerAvatar name={game.player.name} src={game.player.avatar || undefined} />
                </div>
              );
            // 功能注释：连续相同错误只留最后一张；解析失败也走普通提示条
            if (t.error) {
              if (sameTurnError(t.error, game.story[idx + 1]?.error)) return null;
              return <ErrorBanner key={t.id} error={t.error} />;
            }
            // 连续的「纯系统日志」turn 相互收紧，避免每条动作提示都隔开一大截
            const isSysTurn = (x?: Turn) => !!x && x.role === "ai" && x.segments.length > 0 && x.segments.every((s) => s.kind === "system");
            const tight = isSysTurn(t) && isSysTurn(game.story[idx - 1]);
            return (
              <div key={t.id} className={`animate-pop ${tight ? "-mt-4" : ""}`}>
                <Segments segments={t.segments} npcs={game.npcs} playerAvatar={game.player.avatar} playerName={game.player.name} />
                <Thoughts thoughts={t.thoughts} npcs={game.npcs} />
                <ChangeChips changes={t.changes} />
                <CastRow segments={t.segments} changes={t.changes} npcs={game.npcs} />
                {!isSysTurn(t) && <TurnActions turnId={t.id} latest={t.id === lastAiId} />}
              </div>
            );
          })}

          {/* 流式实时文本（独立订阅，不牵动整页） */}
          {busy && <LiveNarration scrollRef={scrollRef} following={following} />}
        </div>
      </div>

      {/* 选项 / 自定义输入 */}
      <div className="shrink-0 border-t border-line bg-paper-2/90 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-2xl">
          {!busy && (game.options?.length ?? 0) > 0 && !custom && (
            <div className="mb-2 grid gap-2">
              {(game.options ?? []).slice(0, 3).map((o, i) => (
                <button
                  key={i}
                  onClick={() => send(o.value)}
                  className="option-btn group flex items-center gap-2 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-left text-ink transition hover:border-jade hover:bg-jade/8"
                >
                  <IconSparkle width={15} height={15} className="shrink-0 text-jade opacity-60 transition group-hover:opacity-100" />
                  {o.label}
                </button>
              ))}
            </div>
          )}

          {/* 底层规则 · 选项模式：关闭自由输入后只能点选项（没有选项时仍允许输入，避免卡死） */}
          {!freeInput && (game.options?.length ?? 0) > 0 ? null : custom || (game.options?.length ?? 0) === 0 ? (
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                placeholder="写下你的行动或台词……（Enter 发送 / Shift+Enter 换行）"
                rows={1}
                disabled={busy}
                className="story-input max-h-32 min-h-[42px] flex-1 resize-none rounded-xl border border-line bg-paper px-3 py-2.5 text-[14px] text-ink outline-none transition focus:border-jade disabled:opacity-60"
              />
              <button
                onClick={() => send(input)}
                disabled={busy || !input.trim()}
                aria-label="发送"
                className="flex h-[42px] w-[42px] shrink-0 items-center justify-center rounded-xl bg-jade text-paper-2 transition hover:brightness-110 disabled:opacity-40"
              >
                <IconSend width={18} height={18} />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setCustom(true)}
              disabled={busy}
              className="w-full rounded-xl border border-dashed border-line py-2 text-[13px] text-ink-soft transition hover:border-jade hover:text-jade disabled:opacity-50"
            >
              <span className="inline-flex items-center justify-center gap-1"><IconPencil size={14} /> 自定义行动</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

