/* 邮箱收件人规则：与「选择认识的人」文案一致——仅已结识 NPC 可收信。 */
import type { GameState, Npc } from "../lib/types";

const MAIL_TO_MAX = 60;

/**
 * 功能注释：写邮件可选收件人 = 花名册中已入 sim.metPeople、有名字、非 stranger 占位。
 * 未结识角色（如开局未入人脉的羂索）不得出现在下拉列表。
 */
export function mailRecipientCandidates(g: Pick<GameState, "npcs" | "sim">, limit = MAIL_TO_MAX): Npc[] {
  const met = new Set(g.sim?.metPeople ?? []);
  return (g.npcs ?? [])
    .filter((n) => !!n.name?.trim() && !n.id.startsWith("stranger") && met.has(n.id))
    .slice(0, limit);
}

/**
 * 功能注释：发送前二次校验。返回错误文案；通过则 null。
 * 调用方应拦截发送并保留主题 / 正文，仅提示重选收件人。
 */
export function mailRecipientError(g: Pick<GameState, "npcs" | "sim">, toPid: string): string | null {
  const id = String(toPid ?? "").trim();
  if (!id) return "请选择收件人";
  if (!(g.sim?.metPeople ?? []).includes(id)) {
    return "只能发给已结识的人，请重新选择收件人";
  }
  if (!(g.npcs ?? []).some((n) => n.id === id)) {
    return "收件人已失效，请重新选择";
  }
  return null;
}
