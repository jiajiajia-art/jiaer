/* 手机邀约 -> 玩家确认加入日程 -> 推进到约定日上演对应剧情
 * 存档字段 GameState.storyAppts；微信聊天气泡 / 票务等 App 共用。 */
import type { GameState } from "../lib/types";
import { dowOf } from "./logic";

export type StoryApptSource = "wechat" | "sms" | "call" | "mail" | "ticket" | "other";

export type StoryAppt = {
  id: string;
  day: number;
  clockMin?: number;
  title: string;
  summary: string;
  withPid?: string;
  withName?: string;
  place?: string;
  source: StoryApptSource;
  prompt: string;
  status: "pending" | "fired" | "skipped" | "cancelled";
  createdAt: number;
};

export type StoryApptDraft = Omit<StoryAppt, "id" | "status" | "createdAt"> & { id?: string };

export type ChatInvite = {
  accepted: boolean;
  when?: string;
  place?: string;
  what?: string;
};

const uid = () => `appt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;

const WD: Record<string, number> = {
  "一": 0, "二": 1, "三": 2, "四": 3, "五": 4, "六": 5, "日": 6, "天": 6,
};

export function parseRelativeWhen(raw: string | undefined, curDay: number, curClock = 480): { day: number; clockMin?: number } | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  let day = curDay;
  let clockMin: number | undefined;

  if (/大后天/.test(text)) day = curDay + 3;
  else if (/后天/.test(text)) day = curDay + 2;
  else if (/明天|明儿|明早|明晚|明日/.test(text)) day = curDay + 1;
  else if (/今天|今晚|今早|中午|下午|夜里/.test(text)) day = curDay;
  else {
    const after = text.match(/(\d+)\s*天\s*后/);
    if (after) day = curDay + Math.max(1, Math.min(30, Number(after[1]) || 1));
    else {
      const wd = text.match(/(?:本|下)?(?:周|星期|礼拜)([一二三四五六日天])/);
      if (wd) {
        const target = WD[wd[1]];
        const now = dowOf(curDay);
        let delta = (target - now + 7) % 7;
        if (delta === 0 && !/今天|今晚/.test(text)) delta = /下(?:周|星期|礼拜)/.test(text) ? 7 : (curClock >= 20 * 60 ? 7 : 0);
        if (/下(?:周|星期|礼拜)/.test(text) && delta < 7) delta += 7;
        day = curDay + delta;
      } else {
        day = curDay + 1;
      }
    }
  }

  const hm = text.match(/(\d{1,2})\s*[:：点时]\s*(\d{0,2})/);
  if (hm) {
    const h = Math.min(23, Math.max(0, Number(hm[1]) || 0));
    const m = Math.min(59, Math.max(0, Number(hm[2]) || 0));
    clockMin = h * 60 + m;
  } else if (/凌晨|清晨|早上|早晨|上午/.test(text)) clockMin = 9 * 60;
  else if (/中午/.test(text)) clockMin = 12 * 60;
  else if (/下午/.test(text)) clockMin = 15 * 60;
  else if (/傍晚|黄昏/.test(text)) clockMin = 18 * 60;
  else if (/晚上|晚间|夜里|今晚|明晚/.test(text)) clockMin = 19 * 60;

  return { day: Math.max(curDay, day), clockMin };
}

export function parseChatInvite(raw: unknown): ChatInvite | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const o = raw as Record<string, unknown>;
  const accepted = o.accepted === true || o.accepted === "true" || o.accepted === 1;
  const when = typeof o.when === "string" ? o.when.trim().slice(0, 40) : undefined;
  const place = typeof o.place === "string" ? o.place.trim().slice(0, 40) : undefined;
  const what = typeof o.what === "string" ? o.what.trim().slice(0, 60) : undefined;
  if (!when && !place && !what) return undefined;
  return {
    accepted: accepted || (o.accepted == null && !!when),
    when,
    place,
    what,
  };
}

export function heuristicInvite(playerText: string, npcBubbles: string[]): ChatInvite | undefined {
  const all = `${playerText}\n${npcBubbles.join("\n")}`;
  if (!/(约|见面|过来|去|到|聚|吃饭|喝茶|看电影|逛街|约会)/.test(all)) return undefined;
  if (!/(好[的呀啊]|可以|行|没问题|那就|定了|不见不散|到时见|明天见|今晚见|周末见|约好)/.test(all)) return undefined;
  if (/(改期|取消|去不了|来不了|下次吧|再说|没空|不行|不要)/.test(all) && !/(还是|那就还是|改成)/.test(all)) return undefined;
  const whenHit = all.match(/(大?后天|明天|今晚|今天|本?[周星期礼拜][一二三四五六日天]|\d+\s*天后|\d{1,2}\s*[:：点](?:\s*\d{0,2})?)/);
  return { accepted: true, when: whenHit?.[0], what: undefined, place: undefined };
}

export function draftFromInvite(
  g: GameState,
  invite: ChatInvite,
  opts: { withPid?: string; withName?: string; source?: StoryApptSource; playerLine?: string; npcLines?: string[] },
): StoryApptDraft | null {
  if (!invite.accepted) return null;
  const parsed = parseRelativeWhen(invite.when, g.sim.day ?? 0, g.sim.clockMin ?? 480);
  if (!parsed) return null;
  const who = opts.withName || (opts.withPid ? g.npcs.find((n) => n.id === opts.withPid)?.name : "") || "对方";
  const what = invite.what?.trim() || "赴约见面";
  const place = invite.place?.trim();
  const whenLabel = invite.when?.trim() || `第 ${parsed.day + 1} 天`;
  const title = place ? `${who} · ${what}` : (who ? `与${who}${what}` : what);
  const summary = [whenLabel, place && `地点：${place}`, what].filter(Boolean).join(" · ");
  const chatBits = [...(opts.npcLines ?? []).slice(-3), opts.playerLine].filter(Boolean).join(" / ");
  const prompt = [
    "【日程赴约 · 幕后指令，不是主角的台词】约定时间已到。",
    `主角此前与「${who}」约好：${summary}。`,
    chatBits ? `相关通讯摘要：${chatBits.slice(0, 160)}。` : "",
    place ? `请把场景落到「${place}」（若与主角当前所在地不同，先自然写抵达）。` : "请按约定地点或双方当下合理的见面地点开场。",
    `${who}应如约出现（或合乎剧情地迟到/改期说明）。写见面当下的对话与氛围，承接此前通讯里敲定的事，结尾给出后续选项。`,
    "不得当成没发生过；不得让不知情的人无故知道私聊内容。",
  ].filter(Boolean).join("");
  return {
    day: parsed.day,
    clockMin: parsed.clockMin,
    title: title.slice(0, 40),
    summary: summary.slice(0, 120),
    withPid: opts.withPid,
    withName: who,
    place,
    source: opts.source ?? "wechat",
    prompt,
  };
}

export function draftFromTicket(
  g: GameState,
  ticket: { name: string; when: string; venue: string; artist?: string },
): StoryApptDraft | null {
  const parsed = parseRelativeWhen(ticket.when, g.sim.day ?? 0, g.sim.clockMin ?? 480)
    ?? { day: (g.sim.day ?? 0) + 1, clockMin: 19 * 60 };
  const title = ticket.name.slice(0, 40) || "演出";
  const summary = [ticket.when, ticket.venue, ticket.artist].filter(Boolean).join(" · ");
  return {
    day: parsed.day,
    clockMin: parsed.clockMin,
    title,
    summary: summary.slice(0, 120),
    place: ticket.venue || undefined,
    source: "ticket",
    prompt: [
      "【日程赴约 · 幕后指令，不是主角的台词】演出/活动时间到了。",
      `主角此前购票：${summary || title}。`,
      ticket.venue ? `请把场景落到「${ticket.venue}」。` : "",
      "写主角到场观演/参加活动的片段（入场、现场气氛、若有熟人或偶遇可自然写），结尾给出后续选项。",
    ].filter(Boolean).join(""),
  };
}

export function addStoryAppt(g: GameState, draft: StoryApptDraft): GameState {
  const row: StoryAppt = {
    ...draft,
    id: draft.id || uid(),
    status: "pending",
    createdAt: Date.now(),
  };
  const list = [...(g.storyAppts ?? []).filter((a) => a.id !== row.id), row].slice(-40);
  return { ...g, storyAppts: list };
}

export function skipStoryAppt(g: GameState, id: string): GameState {
  return {
    ...g,
    storyAppts: (g.storyAppts ?? []).map((a) => (a.id === id ? { ...a, status: "skipped" as const } : a)),
  };
}

export function markApptFired(g: GameState, id: string): GameState {
  return {
    ...g,
    storyAppts: (g.storyAppts ?? []).map((a) => (a.id === id ? { ...a, status: "fired" as const } : a)),
  };
}

export function dueStoryAppts(g: GameState): StoryAppt[] {
  const day = g.sim.day ?? 0;
  const clock = g.sim.clockMin ?? 480;
  return (g.storyAppts ?? []).filter((a) => {
    if (a.status !== "pending") return false;
    if (a.day < day) return true;
    if (a.day > day) return false;
    if (a.clockMin == null) return true;
    return clock >= a.clockMin;
  }).sort((a, b) => a.day - b.day || (a.clockMin ?? 0) - (b.clockMin ?? 0));
}

export function pendingApptsPrompt(g: GameState): string {
  const pending = (g.storyAppts ?? []).filter((a) => a.status === "pending").slice(0, 6);
  if (!pending.length) return "";
  const day = g.sim.day ?? 0;
  const lines = pending.map((a) => {
    const rel = a.day === day ? "今天" : a.day === day + 1 ? "明天" : `第 ${a.day + 1} 天`;
    const t = a.clockMin != null ? ` ${String(Math.floor(a.clockMin / 60)).padStart(2, "0")}:${String(a.clockMin % 60).padStart(2, "0")}` : "";
    return `· ${rel}${t}|${a.title}${a.place ? ` @${a.place}` : ""}（${a.summary}）`;
  });
  return `\n【玩家已确认的日程赴约】\n${lines.join("\n")}\n未到点只作背景；到点由系统单独开一场赴约剧情，正文里不要抢先演完。\n`;
}