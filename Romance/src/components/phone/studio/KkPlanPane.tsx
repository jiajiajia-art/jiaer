/**
 * 工坊「方案」页签：把引导规划的回答 + 实际生成的 kkapp 配置整理成结构化方案
 * （需求 / 功能模块 / 页面结构 / 数据模型），可导出 JSON 或 skill 配置，并给出游戏 SDK 接入示例。
 * 页面结构与数据模型实时从配置推导，对话里改需求后这里自动跟着变。
 */
import { useMemo, useState, type ReactNode } from "react";
import {
  buildStructuredPlan,
  downloadText,
  nextPlanStage,
  PLAN_STAGES,
  planFileBase,
  planToJson,
  planToSkill,
} from "./kkPlan";
import type { PlayerKkApp } from "./kkPlayer";

const ACCENT = "var(--jade)";
const LINE = "var(--line)";
const CARD = "var(--paper-2)";

function Section({ title, kicker, children }: { title: string; kicker?: string; children: ReactNode }) {
  return (
    <section className="rounded-[1rem] border px-3.5 py-3" style={{ borderColor: LINE, background: CARD }}>
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="text-[13px] font-bold text-ink">{title}</h3>
        {kicker ? <span className="text-[10.5px] text-ink-soft">{kicker}</span> : null}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-[11.5px] text-ink-soft">{children}</p>;

function Row({ k, v }: { k: string; v: ReactNode }) {
  return (
    <div className="flex gap-2 py-1 text-[12px] leading-snug">
      <span className="w-14 shrink-0 text-ink-soft">{k}</span>
      <span className="min-w-0 flex-1 text-ink">{v || <span className="text-ink-soft/70">还没聊到</span>}</span>
    </div>
  );
}

function Code({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="overflow-hidden rounded-[0.8rem]" style={{ background: "#16181d" }}>
      <div className="flex items-center justify-between px-3 py-1.5 text-[10.5px] text-white/55">
        <span>{label}</span>
        <button
          type="button"
          className="font-bold text-white/80"
          onClick={() => {
            void navigator.clipboard?.writeText(text).then(() => {
              setCopied(true);
              window.setTimeout(() => setCopied(false), 1400);
            });
          }}
        >
          {copied ? "已复制" : "复制"}
        </button>
      </div>
      <pre className="max-h-56 overflow-auto px-3 pb-3 font-mono text-[10.5px] leading-relaxed text-[#d7e3d9]">{text}</pre>
    </div>
  );
}

export default function KkPlanPane({
  app,
  scopeLabel,
  usageLabel,
  designName,
  fieldLabel,
  onBackToChat,
  onAsk,
  busy,
}: {
  app: PlayerKkApp;
  scopeLabel: string;
  usageLabel: string;
  designName: string;
  fieldLabel: (id: string) => string;
  onBackToChat: () => void;
  onAsk: (text: string) => void;
  busy?: boolean;
}) {
  const sp = useMemo(
    () =>
      buildStructuredPlan({
        name: app.name,
        summary: app.summary,
        spec: app.spec,
        plan: app.plan,
        scope: scopeLabel,
        usage: usageLabel,
        design: designName,
        fieldLabel,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fieldLabel 每次渲染都是新函数，按内容依赖即可
    [app.name, app.summary, app.spec, app.plan, scopeLabel, usageLabel, designName],
  );
  const base = planFileBase(app.name);
  const missing = PLAN_STAGES.filter((s) => !String(app.plan?.[s.id] || "").trim());
  const planning = nextPlanStage(app.plan) !== null;
  const r = sp.requirement;
  const dm = sp.dataModel;

  const sdkPrompt = [r.goal, r.audience && `给${r.audience}用`].filter(Boolean).join("，") || app.name;
  const inGame = `// 游戏脚本内（与 funloom 同页面）
const sdk = window.FunloomAppSDK;
const result = await sdk.generate({
  prompt: ${JSON.stringify(sdkPrompt)},
  features: ${JSON.stringify(sp.modules.filter((m) => m.from === "对话").map((m) => m.name).slice(0, 5))},
  scope: ${JSON.stringify(scopeLabel === "通用" ? "adaptive" : "script")},
  usage: "local",            // local | platform_ai | game_cost | both
});
const appId = sdk.install(result);   // 存为草稿，可 sdk.openStudio({ id: appId }) 继续改
// 或者直接打开引导式对话：
sdk.openStudio({ prompt: ${JSON.stringify(sdkPrompt)} });`;
  const h5 = `// H5 游戏（iframe 嵌在 funloom 里）——postMessage 调用
function funloom(action, payload) {
  return new Promise((resolve, reject) => {
    const requestId = Math.random().toString(36).slice(2);
    const onMsg = (e) => {
      const d = e.data;
      if (d?.type !== "funloom.app:result" || d.requestId !== requestId) return;
      window.removeEventListener("message", onMsg);
      d.ok ? resolve(d.data) : reject(new Error(d.error));
    };
    window.addEventListener("message", onMsg);
    window.parent.postMessage({ type: "funloom.app", action, requestId, payload }, "*");
  });
}
// action: generate | install | openStudio | fields | list
const tool = await funloom("generate", { prompt: "做一个背包整理小工具", scope: "adaptive", usage: "local" });
await funloom("install", tool);`;

  return (
    <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3" style={{ background: "color-mix(in srgb, var(--ink) 3.5%, var(--paper))" }} data-kk-plan-pane="1">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-bold text-ink">{app.name || "未命名应用"}</p>
          <p className="truncate text-[11.5px] text-ink-soft">结构化方案 · 随对话与预览实时同步</p>
        </div>
        <button
          type="button"
          onClick={() => downloadText(`${base}.plan.json`, planToJson(sp, app.spec))}
          className="shrink-0 rounded-full border px-3 py-1.5 text-[11.5px] font-bold text-ink"
          style={{ borderColor: LINE, background: CARD }}
        >
          导出 JSON
        </button>
        <button
          type="button"
          onClick={() => downloadText(`${base}.SKILL.md`, planToSkill(sp, app.spec), "text/markdown")}
          className="shrink-0 rounded-full px-3 py-1.5 text-[11.5px] font-bold text-white"
          style={{ background: ACCENT }}
        >
          导出 Skill
        </button>
      </div>

      {missing.length && !app.plan?.skipped ? (
        <div className="flex items-center gap-2 rounded-[0.8rem] px-3 py-2" style={{ background: `color-mix(in srgb, ${ACCENT} 8%, ${CARD})` }}>
          <p className="min-w-0 flex-1 text-[11.5px] leading-snug text-ink">
            还差：{missing.map((m) => m.label).join("、")}。{planning ? "回对话继续回答提问卡。" : "可以让助手按现在的应用补齐。"}
          </p>
          <button
            type="button"
            disabled={busy && !planning}
            onClick={planning ? onBackToChat : () => onAsk(`帮我补充方案里的「${missing.map((m) => m.label).join("、")}」，先问我再改应用。`)}
            className="shrink-0 text-[11.5px] font-bold disabled:opacity-40"
            style={{ color: ACCENT }}
          >
            {planning ? "回对话" : "去补充"}
          </button>
        </div>
      ) : null}

      <Section title="需求" kicker="做什么 · 给谁用">
        <Row k="做什么" v={r.goal} />
        <Row k="给谁用" v={r.audience} />
        <Row k="范围" v={r.scope} />
        <Row k="用量" v={r.usage} />
        <Row k="设计" v={r.design} />
        {r.notes ? <Row k="页面设想" v={r.notes} /> : null}
      </Section>

      <Section title="功能模块" kicker={`${sp.modules.length} 个`}>
        {sp.modules.length ? (
          <ul className="space-y-1.5">
            {sp.modules.map((m, i) => (
              <li key={`${m.name}-${i}`} className="flex items-start gap-2 text-[12px]">
                <span className="mt-[3px] shrink-0 rounded px-1 py-[1px] text-[9.5px] font-bold" style={{ background: m.from === "对话" ? `color-mix(in srgb, ${ACCENT} 14%, transparent)` : "rgba(0,0,0,.06)", color: m.from === "对话" ? ACCENT : undefined }}>
                  {m.from}
                </span>
                <span className="min-w-0 flex-1">
                  <b className="font-semibold text-ink">{m.name}</b>
                  {m.actions.length ? <span className="block text-[11px] text-ink-soft">{m.actions.join(" / ")}</span> : null}
                </span>
              </li>
            ))}
          </ul>
        ) : <Empty>先在对话里说核心功能，或让助手搭出页面。</Empty>}
      </Section>

      <Section title="页面结构" kicker={`${sp.pages.length} 页`}>
        <ol className="space-y-2">
          {sp.pages.map((p) => (
            <li key={p.id} className="rounded-[0.7rem] border px-2.5 py-2" style={{ borderColor: LINE }}>
              <div className="flex items-center gap-1.5 text-[12px]">
                {p.home ? <span className="rounded px-1 text-[9.5px] font-bold text-white" style={{ background: ACCENT }}>首页</span> : null}
                <b className="min-w-0 flex-1 truncate text-ink">{p.title}</b>
                {p.tab ? <span className="shrink-0 text-[10.5px] text-ink-soft">底栏「{p.tab}」</span> : <span className="shrink-0 text-[10.5px] text-ink-soft">详情页</span>}
              </div>
              <p className="mt-1 font-mono text-[10.5px] leading-relaxed text-ink-soft">{p.blocks.join(" → ") || "（空）"}</p>
              {p.links.length ? <p className="mt-0.5 text-[10.5px] text-ink-soft">跳转 → {p.links.join("、")}</p> : null}
            </li>
          ))}
        </ol>
      </Section>

      <Section title="数据模型" kicker="字段 · 状态 · 内容">
        <p className="text-[11px] font-bold text-ink-soft">游戏字段</p>
        {dm.gameFields.length ? (
          <ul className="mb-2 mt-1 space-y-1">
            {dm.gameFields.map((f) => (
              <li key={f.id} className="text-[11.5px] leading-snug text-ink">
                <b>{f.label}</b> <span className="font-mono text-[10px] text-ink-soft">{f.id}</span>
                <span className="block text-[10.5px] text-ink-soft">读：{f.readBy.join("、") || "—"} · 写：{f.writtenBy.join("、") || "—"}</span>
              </li>
            ))}
          </ul>
        ) : <p className="mb-2 mt-1 text-[11px] text-ink-soft">{scopeLabel === "通用" ? "通用应用不接游戏字段" : "暂未接入本局字段"}</p>}
        <p className="text-[11px] font-bold text-ink-soft">本地状态</p>
        {dm.localState.length ? (
          <ul className="mb-2 mt-1 space-y-0.5">
            {dm.localState.map((x) => <li key={x.key} className="text-[11.5px] text-ink"><b>{x.by}</b> <span className="text-ink-soft">· {x.rule}</span></li>)}
          </ul>
        ) : <p className="mb-2 mt-1 text-[11px] text-ink-soft">无一次性 / 冷却 / 代价规则</p>}
        <p className="text-[11px] font-bold text-ink-soft">内容集合</p>
        {dm.collections.length ? (
          <ul className="mb-2 mt-1 space-y-0.5">
            {dm.collections.map((c, i) => <li key={`${c.page}-${i}`} className="text-[11.5px] text-ink">{c.page} · {c.name} <span className="text-ink-soft">（{c.kind}，{c.count} 条）</span></li>)}
          </ul>
        ) : <p className="mb-2 mt-1 text-[11px] text-ink-soft">还没有列表 / 动态</p>}
        {dm.aiContent.length ? (
          <>
            <p className="text-[11px] font-bold text-ink-soft">平台 AI 现写</p>
            <ul className="mt-1 space-y-0.5">
              {dm.aiContent.map((a, i) => <li key={i} className="text-[11.5px] text-ink">{a.page} · {a.block}<span className="block text-[10.5px] text-ink-soft">{a.prompt}</span></li>)}
            </ul>
          </>
        ) : null}
        {dm.notes ? <p className="mt-2 text-[11px] leading-snug text-ink-soft">对话里说的：{dm.notes}</p> : null}
      </Section>

      <Section title="游戏 SDK 接入" kicker="window.FunloomAppSDK">
        <p className="mb-2 text-[11.5px] leading-snug text-ink-soft">
          游戏里直接调用同一套对话生成能力：一句话生成游戏内工具、装进小手机，或打开这个引导式工坊。H5 游戏跨域调用时会先征得玩家同意，生成走玩家自己的平台额度。
        </p>
        <div className="space-y-2">
          <Code label="游戏脚本 · 同页面" text={inGame} />
          <Code label="H5 游戏 · iframe postMessage" text={h5} />
        </div>
      </Section>
    </div>
  );
}
