/* 首页「主线」卡：只读创作者配的 storylines，不用引擎推的排日程/通告/推进日子。 */
import { configuredConds } from "../game/safeConds.ts";
import type { FixedCond, QuestState, Storyline } from "./types";

export type HomeMainQuest = {
  lineId: string;
  lineName: string;
  /** 当前这一步要做什么（节点名） */
  stepName: string;
  /** 节点说明，可空 */
  stepDesc?: string;
  /** 等到时间文案；没有就不显示第二行 */
  waitLabel?: string;
  /** 功能注释：已完成节点数（进度条分子） */
  done: number;
  /** 功能注释：主线总节点数（进度条分母，至少 1） */
  total: number;
  /** 功能注释：0~1，供小说模式顶栏进度条使用 */
  progress: number;
  /** 功能注释：当前节点的完成条件（任务页展示给玩家；空 = 作者没写，剧情自由推进） */
  conds: FixedCond[];
};

type QuestSrc = { flags?: Record<string, number>; clockMin?: number; day?: number; eventsFired?: string[] };
/** 功能注释：固定事件 id → 触发日期（YYYY.MM.DD）；节点靠「事件已触发」推进时，用它给出「等到…」 */
export type EventDateMap = Record<string, string | undefined>;

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

const qFlag = (s: QuestSrc, id: string) => s.flags?.[`quest:${id}`] ?? 0;

/** 功能注释：与 fixedEvents.nodeState 同口径，本地实现以免单测拖入 registry */
function nodeState(line: Storyline, idx: number, s: QuestSrc): QuestState {
  const f = qFlag(s, line.nodes[idx].id);
  if (f > 0) return "done";
  if (f < 0) return "failed";
  if (qFlag(s, line.id) !== 0) return "pending";
  return line.nodes.slice(0, idx).every((n) => n.optional || qFlag(s, n.id) > 0) ? "active" : "pending";
}

/** 功能注释：把「14:00」收成「下午两点」一类口语句，给首页第二行用 */
export function friendlyClockLabel(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm.trim();
  const h = Number(m[1]) % 24;
  const min = Number(m[2]);
  const period = h < 5 ? "晚上" : h < 8 ? "早晨" : h < 11 ? "上午" : h < 14 ? "中午" : h < 17 ? "下午" : h < 19 ? "傍晚" : "晚上";
  const h12 = h === 0 ? 12 : h > 12 ? h - 12 : h;
  const cn = ["零", "一", "两", "三", "四", "五", "六", "七", "八", "九", "十", "十一", "十二"];
  const hourWord = cn[h12] ?? String(h12);
  if (min === 0) return `${period}${hourWord}点`;
  if (min === 30) return `${period}${hourWord}点半`;
  return `${period}${hourWord}点${min}分`;
}

function clockMins(hhmm: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m || Number(m[2]) >= 60) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

function inClock(min: number, from: string, to: string): boolean {
  const a = clockMins(from), b = clockMins(to);
  if (a == null || b == null) return true;
  return a <= b ? min >= a && min <= b : min >= a || min <= b;
}

function dateKey(value?: string): string | undefined {
  const match = /^(\d{4})[.\/-](\d{1,2})[.\/-](\d{1,2})$/.exec(str(value));
  return match && [match[1], match[2].padStart(2, "0"), match[3].padStart(2, "0")].join(".") || undefined;
}

/** 功能注释：当前步若还没进 clock / date 窗口，给出「等到…」；已满足则不写，避免空行 */
export function waitLabelFromConds(conds: FixedCond[] | undefined, s: QuestSrc, todayYmd?: string, eventDates?: EventDateMap): string | undefined {
  if (!conds?.length) return undefined;
  const now = s.clockMin ?? 0;
  const today = dateKey(todayYmd);
  for (const c of conds) {
    if (c.kind === "clock") {
      if (!inClock(now, c.from, c.to)) {
        const from = clockMins(c.from);
        if (from != null && now < from) return `等到${friendlyClockLabel(c.from)}`;
        // 跨午夜窗口：当前在窗口外且未到 from
        if (from != null) return `等到${friendlyClockLabel(c.from)}`;
      }
    }
    if (c.kind === "date" && c.op === "gte" && today) {
      const date = dateKey(c.date);
      if (date && today < date) return `等到 ${date}`;
    }
    // 功能注释：节点等某个定日事件上演（B-04）——没写等待文案时顶栏会让玩家误以为已进入下一章
    if (c.kind === "event" && today && !(s.eventsFired ?? []).includes(c.key)) {
      const date = dateKey(eventDates?.[c.key]);
      if (date && today < date) return `等到 ${date}`;
    }
  }
  return undefined;
}

function activeNode(line: Storyline, s: QuestSrc) {
  if (line.enabled === false || !line.nodes?.length) return null;
  if (qFlag(s, line.id) !== 0) return null;
  for (let i = 0; i < line.nodes.length; i++) {
    if (nodeState(line, i, s) === "active") return line.nodes[i];
  }
  return null;
}

/** 功能注释：按节点完成态算主线进度（完成数 / 总节点），给顶栏进度条用 */
export function questProgressOf(line: Storyline, s: QuestSrc): { done: number; total: number; progress: number } {
  const nodes = line.nodes ?? [];
  const total = Math.max(1, nodes.length);
  let done = 0;
  for (let i = 0; i < nodes.length; i++) {
    if (nodeState(line, i, s) === "done") done += 1;
  }
  return { done, total, progress: Math.min(1, done / total) };
}

/**
 * 功能注释：首页主线卡数据。创作者没配主线 → null（整块不出现）。
 * 配了则取第一条仍在进行的主线的当前节点；等待时间有则附带，没有就不带第二行。
 */
export function homeMainQuest(s: QuestSrc, lines: Storyline[] | undefined, todayYmd?: string, eventDates?: EventDateMap): HomeMainQuest | null {
  const list = (lines ?? []).filter((l) => l.enabled !== false && l.nodes?.length);
  if (!list.length) return null;
  for (const line of list) {
    const node = activeNode(line, s);
    if (!node) continue;
    const stepName = str(node.name) || str(line.name) || "主线";
    const stepDesc = str(node.desc) || undefined;
    const waitLabel = waitLabelFromConds(node.conds, s, todayYmd, eventDates);
    const prog = questProgressOf(line, s);
    return {
      lineId: line.id,
      lineName: str(line.name) || "主线",
      stepName,
      stepDesc,
      waitLabel,
      done: prog.done,
      total: prog.total,
      progress: prog.progress,
      // 功能注释：未选齐的脏条件（如空 MOD 配置）不塞给任务页，避免玩家看见「未选 MOD」
      conds: configuredConds(Array.isArray(node.conds) ? node.conds : []),
    };
  }
  return null;
}
