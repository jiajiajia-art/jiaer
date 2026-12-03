/* 玩家 kkapp 审核：上架 / 二次编辑后再审。
 * ① 规则硬拦（有名、有页面）→ ② AI 审核员给意见；离开页面不中断。 */
import { useSyncExternalStore } from "react";
import { complete, isConfigured } from "../../../lib/ai";
import { friendlyAIError } from "../../../lib/aiError";
import { loadConfig } from "../../../lib/store";
import { stringifyPhoneAppSpec } from "../../../../../src/lib/phoneAppAiChat";
import {
  patchPlayerKkApp,
  type PlayerKkApp,
  type PlayerKkReviewRecord,
} from "./kkPlayer";

export const KK_REVIEW_STEPS = ["资料审核", "功能抽查", "内容合规", "体验评估", "出具意见"] as const;

const progress = new Map<string, number>();
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
let snap = new Map(progress);
export const useKkReviewProgress = (id: string) =>
  useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => snap).get(id);
const setStep = (id: string, n: number | undefined) => {
  if (n === undefined) progress.delete(id);
  else progress.set(id, n);
  snap = new Map(progress);
  emit();
};

const SYS = `你是小手机「应用商店」的审核员，审核玩家在游玩某一作品时用 kkapp 工坊做出的应用。
规范：
1. 资料：名称简洁不误导（不能是「未命名应用」）；简介如实。
2. 功能：至少有可点的主页面与主操作；不要空壳。
3. 内容合规：不含赌博、色情、暴力、诈骗、侵权。
4. 体验：导航清楚，文案友好，贴合本局世界观气质即可。
评分每项 0~100，任一项低于 60 或合规问题即驳回。
只输出一个 JSON：{"ok":true|false,"scores":{"资料":0,"功能":0,"合规":0,"体验":0},"opinion":"一句话结论","reasons":["驳回原因，通过时为空"],"suggestions":["具体修改建议，最多 4 条"]}`;

function brief(a: PlayerKkApp) {
  return JSON.stringify({
    名称: a.name,
    简介: a.summary,
    分类: a.category,
    类型: a.type,
    版本: a.version || "1.0.0",
    来源作品: a.origin?.worldName,
    制作人: a.origin?.playerName || a.developer,
    配置: a.spec,
  }).slice(0, 6000);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const running = new Set<string>();

function ruleGate(a: PlayerKkApp): { ok: boolean; opinion: string; reasons: string[] } {
  const reasons: string[] = [];
  if (!a.name.trim() || a.name === "未命名应用" || /^未命名/.test(a.name)) reasons.push("请先起正式应用名");
  if (!a.spec?.pages?.length) reasons.push("至少需要一个可运行页面");
  const blocks = (a.spec.pages || []).flatMap((p) => p.blocks || []);
  if (blocks.length < 2) reasons.push("页面内容太少，请先在对话里把主功能做出来");
  if (reasons.length) return { ok: false, opinion: "资料或功能未达标，暂不能过审。", reasons };
  return { ok: true, opinion: "规则检查通过。", reasons: [] };
}

export async function startKkReview(app: PlayerKkApp, onTip?: (t: string) => void) {
  if (running.has(app.id)) return;
  running.add(app.id);
  patchPlayerKkApp(app.id, { status: "reviewing", reviewStartedAt: Date.now(), reviewError: undefined });
  onTip?.("审核员正在看你的应用…");
  const finish = (rec: PlayerKkReviewRecord) => {
    patchPlayerKkApp(app.id, (cur) => ({
      status: rec.ok ? "approved" : "rejected",
      review: { opinion: rec.opinion, reasons: rec.reasons, suggestions: rec.suggestions, at: rec.at },
      reviews: [rec, ...(cur.reviews ?? [])].slice(0, 20),
      reviewStartedAt: undefined,
      reviewError: undefined,
    }));
    onTip?.(rec.ok ? "审核通过了，可以发布到应用商店。" : "被驳回了，按意见改完再提交。");
  };
  try {
    setStep(app.id, 0); await wait(500);
    const gate = ruleGate(app);
    setStep(app.id, 1); await wait(500);
    if (!gate.ok) {
      setStep(app.id, 4); await wait(300);
      return finish({
        at: Date.now(),
        ok: false,
        opinion: gate.opinion,
        reasons: gate.reasons,
        suggestions: ["回到对话把名称和主页面补齐", "改完再点「提交审核」"],
        by: "规则",
        version: app.version || "1.0.0",
      });
    }
    setStep(app.id, 2);
    const cfg = loadConfig();
    if (!isConfigured(cfg)) {
      patchPlayerKkApp(app.id, { status: "pending", reviewStartedAt: undefined, reviewError: "请先登录平台账号，审核员才能审核。" });
      onTip?.("审核需要接入 AI");
      return;
    }
    const raw = await complete(cfg, [
      { role: "system", content: SYS },
      { role: "user", content: `请审核这个本局制作的应用：\n${brief(app)}\n\n配置原文：\n${stringifyPhoneAppSpec(app.spec).slice(0, 4000)}` },
    ]);
    setStep(app.id, 3); await wait(400);
    const m = raw.match(/\{[\s\S]*\}/);
    let v: { ok?: boolean; scores?: Record<string, number>; opinion?: string; reasons?: string[]; suggestions?: string[] };
    try { v = JSON.parse((m?.[0] ?? "").replace(/,\s*([}\]])/g, "$1")); }
    catch { throw new Error("审核员的意见格式有误，请重新提交审核。"); }
    const scores = v.scores ?? {};
    const low = Object.entries(scores).filter(([, n]) => typeof n === "number" && n < 60).map(([k, n]) => `${k}得分 ${n}，低于 60 分`);
    const ok = v.ok === true && !low.length;
    setStep(app.id, 4); await wait(300);
    finish({
      at: Date.now(),
      ok,
      scores,
      by: "AI 审核员",
      version: app.version || "1.0.0",
      opinion: v.opinion || (ok ? "审核通过。" : "审核未通过。"),
      reasons: ok ? [] : [...(v.reasons ?? []), ...low].filter(Boolean).slice(0, 8),
      suggestions: (v.suggestions ?? []).slice(0, 4),
    });
  } catch (e) {
    const msg = e instanceof Error && /AI 配置|格式有误/.test(e.message) ? e.message : friendlyAIError(e).text;
    patchPlayerKkApp(app.id, { status: "pending", reviewStartedAt: undefined, reviewError: msg });
    onTip?.("审核没能完成，稍后再提交一次");
  } finally {
    running.delete(app.id);
    setStep(app.id, undefined);
  }
}

/** 刷新后卡住的「审核中」恢复为待审核 */
export function recoverStaleKkReviews(apps: PlayerKkApp[]) {
  for (const a of apps) {
    if (a.status === "reviewing" && !running.has(a.id)) {
      patchPlayerKkApp(a.id, { status: "pending", reviewStartedAt: undefined, reviewError: "上次审核被中断，请重新提交。" });
    }
  }
}
