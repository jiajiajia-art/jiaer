/**
 * Player kkapp studio: chat -> preview -> list.
 * Opens from App Store; runtime is KkAppRenderer.
 */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { completeWithTools, isConfigured, type ChatMsg } from "../../../lib/ai";
import { friendlyAIError } from "../../../lib/aiError";
import { loadConfig } from "../../../lib/store";
import { useGame } from "../../../store/gameCtx";
import {
  kkSandboxApply,
  kkSandboxCond,
  kkSandboxInit,
  kkSandboxRead,
  type KkSandbox,
} from "../../../mods/kkmod/phoneApp";
import { KkAppView, type KkAppRuntime } from "../KkAppRenderer";
import {
  buildKkPlayerRepairUser,
  buildKkPlayerSystemPrompt,
  judgeKkPlayerTurn,
  kkPlayerEditTools,
  newPlayerKkApp,
  patchPlayerKkApp,
  removePlayerKkApp,
  requestKkStudio,
  savePlayerKkApps,
  usePlayerKkApps,
  type PlayerKkApp,
} from "./kkPlayer";

const MINT = "#3fb68b";

export default function KkStudio({
  onClose,
  developer,
  initialId,
}: {
  onClose: () => void;
  developer: string;
  initialId?: string;
}) {
  const apps = usePlayerKkApps();
  const [curId, setCurId] = useState<string | null>(initialId ?? null);
  const app = apps.find((a) => a.id === curId) ?? null;

  const create = () => {
    const a = newPlayerKkApp(developer);
    savePlayerKkApps([a, ...apps]);
    setCurId(a.id);
  };

  if (!app) {
    return (
      <Shell title="做应用" sub="用 kkapp 配置，装到你的小手机" onClose={onClose}>
        <div className="space-y-3 p-4">
          <div className="rounded-[22px] bg-gradient-to-br from-[#e8f3ff] to-[#f3fff8] p-4">
            <p className="text-[15px] font-bold text-[#1b2a41]">想做个什么应用？</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-[#5b6b80]">
              记账、待办、粉丝墙、小店……跟我说一句，我会生成 kkapp 页面。上架后就能装到主屏。
            </p>
          </div>
          <button type="button" onClick={create} className="w-full rounded-2xl py-3 text-[15px] font-bold text-white" style={{ background: MINT }}>
            ＋ 新建应用
          </button>
          {apps.length > 0 && <p className="pt-1 text-[13px] font-bold text-[#555]">我的应用</p>}
          {apps.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setCurId(a.id)}
              className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left shadow-[0_1px_6px_rgba(0,0,0,.05)]"
            >
              <AppGlyph a={a} size={46} />
              <span className="min-w-0 flex-1">
                <b className="block truncate text-[14.5px] text-[#222]">{a.name || "未命名应用"}</b>
                <span className="block truncate text-[11.5px] text-[#999]">{statusLabel(a)} · {a.type}</span>
              </span>
            </button>
          ))}
        </div>
      </Shell>
    );
  }

  return (
    <Shell title={app.name || "未命名应用"} sub={statusLabel(app)} onClose={onClose} onBack={() => setCurId(null)}>
      <Editor app={app} />
    </Shell>
  );
}

function statusLabel(a: PlayerKkApp) {
  if (a.status === "listed") return "已上架";
  if (a.status === "delisted") return "已下架";
  return "草稿";
}

function Shell({ title, sub, onClose, onBack, children }: { title: string; sub?: ReactNode; onClose: () => void; onBack?: () => void; children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-40 flex flex-col bg-[#f7f8fa]">
      <header className="flex items-center gap-2 border-b border-black/5 bg-white px-3 py-2.5">
        {onBack ? (
          <button type="button" onClick={onBack} className="text-[14px] font-semibold text-[#0a84ff]">‹ 我的应用</button>
        ) : (
          <span className="text-[13px] font-bold text-[#3fb68b]">kkapp</span>
        )}
        <div className="min-w-0 flex-1 text-center">
          <p className="truncate text-[15px] font-bold text-[#222]">{title}</p>
          {sub && <div className="text-[11px] text-[#999]">{sub}</div>}
        </div>
        <button type="button" onClick={onClose} className="rounded-full bg-black/[0.06] px-3 py-1 text-[12px] font-semibold text-[#555]">收起</button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}

function Editor({ app }: { app: PlayerKkApp }) {
  const { cfg } = useGame();
  const ai = isConfigured(cfg ?? loadConfig());
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [preview, setPreview] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const turns = app.turns;

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [turns, busy]);

  const send = async (raw: string) => {
    const text = raw.trim();
    if (!text || busy) return;
    if (!ai) { setErr("请先登录平台账号，才能对话生成应用。"); return; }
    const hist = [...turns, { role: "user" as const, text }];
    patchPlayerKkApp(app.id, { turns: hist });
    setInput("");
    setBusy(true);
    setErr("");
    try {
      const messages: ChatMsg[] = [
        { role: "system", content: buildKkPlayerSystemPrompt(app) },
        ...hist.slice(-10).map((t) => ({ role: t.role, content: t.text })),
      ];
      let out = await completeWithTools(cfg ?? loadConfig(), messages, kkPlayerEditTools(), 90_000);
      let judged = judgeKkPlayerTurn(app, { text: out.text, calls: out.calls.map((c) => ({ name: c.name, args: c.args })) });
      if (judged.needsRepair) {
        out = await completeWithTools(
          cfg ?? loadConfig(),
          [
            ...messages,
            { role: "assistant", content: out.text || "（修改未通过检查）" },
            { role: "user", content: buildKkPlayerRepairUser(judged.issues) },
          ],
          kkPlayerEditTools(),
          90_000,
        );
        judged = judgeKkPlayerTurn(app, { text: out.text, calls: out.calls.map((c) => ({ name: c.name, args: c.args })) });
      }
      patchPlayerKkApp(app.id, {
        ...(judged.applied ? {
          name: judged.app.name,
          summary: judged.app.summary,
          category: judged.app.category,
          type: judged.app.type,
          color: judged.app.color,
          spec: judged.app.spec,
          status: app.status === "listed" ? "draft" : app.status,
        } : {}),
        turns: [...hist, { role: "assistant", text: judged.displayText || "这轮没有可应用的修改。" }],
      });
    } catch (e) {
      const fe = friendlyAIError(e);
      setErr([fe.title, fe.text].filter(Boolean).join(" · "));
      patchPlayerKkApp(app.id, { turns: hist });
      setInput(text);
    } finally {
      setBusy(false);
    }
  };

  const publish = () => {
    const issues: string[] = [];
    if (!app.name.trim()) issues.push("先起个名字");
    if (!app.spec.pages.length) issues.push("至少需要一个页面");
    if (issues.length) { setErr(issues.join("；")); return; }
    patchPlayerKkApp(app.id, { status: "listed", publishedAt: Date.now() });
    window.dispatchEvent(new CustomEvent("phone:user-app-listed", { detail: app.id }));
    setErr("");
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex gap-2 border-b border-black/5 bg-white px-3 py-2">
        <button type="button" disabled={!app.spec.pages.length} onClick={() => setPreview(true)} className="rounded-full border border-black/10 px-3 py-1 text-[12px] font-semibold text-[#333] disabled:opacity-40">预览</button>
        {app.status === "listed" ? (
          <button type="button" onClick={() => patchPlayerKkApp(app.id, { status: "delisted" })} className="rounded-full border border-black/10 px-3 py-1 text-[12px] font-semibold text-[#888]">下架</button>
        ) : (
          <button type="button" onClick={publish} className="rounded-full px-3 py-1 text-[12px] font-bold text-white" style={{ background: MINT }}>上架到商店</button>
        )}
        <button
          type="button"
          onClick={() => { if (confirm(`删除「${app.name}」？`)) removePlayerKkApp(app.id); }}
          className="ml-auto text-[12px] text-[#d33]"
        >
          删除
        </button>
      </div>

      <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
        {!turns.length && (
          <Bubble
            me={false}
            text={ai
              ? "你好！告诉我你想做什么应用，例如「做一个记账本，能记一笔和看总额」。我会用 kkapp 生成页面。"
              : "请先登录平台账号，再回来对话生成应用。"}
          />
        )}
        {turns.map((t, i) => <Bubble key={`${t.role}-${i}`} me={t.role === "user"} text={t.text} />)}
        {busy && <p className="text-[12px] text-[#999]">正在生成…</p>}
        {err && <p className="rounded-xl bg-[#fff4e5] px-3 py-2 text-[12px] text-[#c66a00]">{err}</p>}
        <div ref={endRef} />
      </div>

      <div className="border-t border-black/5 bg-white p-2">
        <div className="mb-1.5 flex flex-wrap gap-1.5">
          {["做一个记账应用", "粉丝留言板", "每日待办", "小店菜单"].map((c) => (
            <button key={c} type="button" disabled={busy || !ai} onClick={() => void send(c)} className="rounded-full border border-[#3fb68b]/25 bg-[#effaf5] px-2.5 py-1 text-[11.5px] font-semibold text-[#2a8c68] disabled:opacity-40">{c}</button>
          ))}
        </div>
        <div className="flex items-center gap-2 rounded-2xl border border-black/10 bg-[#f7f8fa] px-2 py-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.nativeEvent.isComposing) void send(input); }}
            disabled={!ai || busy}
            placeholder={ai ? "说说你想做什么…" : "登录后才能生成"}
            className="min-w-0 flex-1 bg-transparent px-2 py-1.5 text-[13.5px] outline-none"
          />
          <button type="button" disabled={!ai || busy || !input.trim()} onClick={() => void send(input)} className="rounded-full px-3.5 py-1.5 text-[13px] font-bold text-white disabled:opacity-40" style={{ background: MINT }}>发送</button>
        </div>
        <p className="px-1 pt-1 text-[10.5px] text-[#aaa]">{app.spec.pages.length} 页 · {app.spec.pages.reduce((n, p) => n + p.blocks.length, 0)} 块积木 · kkapp@1</p>
      </div>

      {preview && <SandboxPreview app={app} onClose={() => setPreview(false)} />}
    </div>
  );
}

function Bubble({ me, text }: { me: boolean; text: string }) {
  return (
    <div className={`flex ${me ? "justify-end" : "justify-start"}`}>
      <p
        className={`max-w-[82%] whitespace-pre-wrap rounded-[18px] px-3.5 py-2.5 text-[13px] leading-[1.65] ${me ? "rounded-br-sm text-white" : "rounded-bl-sm bg-white text-[#333] shadow-[0_1px_4px_rgba(0,0,0,.06)]"}`}
        style={me ? { background: MINT } : undefined}
      >
        {text}
      </p>
    </div>
  );
}

function SandboxPreview({ app, onClose }: { app: PlayerKkApp; onClose: () => void }) {
  const [box, setBox] = useState<KkSandbox>(() => kkSandboxInit(app.spec));
  const [runs, setRuns] = useState<Record<string, number>>({});
  const rt: KkAppRuntime = useMemo(() => ({
    ready: true,
    day: box.day,
    read: (m) => kkSandboxRead(box, m),
    condsOk: (conds) => !conds?.length || conds.every((c) => kkSandboxCond(c, box)),
    lastRun: (id) => runs[id] ?? 0,
    apply: (a, id) => {
      const { next, changes } = kkSandboxApply(a.effects ?? [], box);
      setBox(next);
      if (a.once || a.cooldownDays) setRuns((r) => ({ ...r, [id]: box.day + 1 }));
      return changes;
    },
  }), [box, runs]);
  const root = typeof document !== "undefined" ? document.getElementById("phone-app-root") : null;
  const view = (
    <div className="absolute inset-0 z-50 bg-white">
      <KkAppView name={app.name} spec={app.spec} rt={rt} onBack={onClose} />
    </div>
  );
  return root ? createPortal(view, root) : view;
}

export function AppGlyph({ a, size }: { a: PlayerKkApp; size: number }) {
  const col = /^#[0-9a-f]{6}$/i.test(a.color) ? a.color : "#c9ccd3";
  if (a.icon) return <img src={a.icon} alt="" className="shrink-0 rounded-[22%] object-cover" style={{ width: size, height: size }} />;
  return (
    <span className="grid shrink-0 place-items-center rounded-[22%] font-bold text-white" style={{ width: size, height: size, background: col, fontSize: size * 0.42 }}>
      {(a.name || "?").charAt(0)}
    </span>
  );
}

export function KkPlayerApps({
  variant,
  installed,
  onInstall,
  onOpenHome,
}: {
  variant: "today" | "list";
  installed?: Set<string>;
  onInstall?: (id: string) => void;
  onOpenHome?: (id: string) => void;
}) {
  const apps = usePlayerKkApps().filter((a) => a.status === "listed");
  if (!apps.length) return null;
  const action = (a: PlayerKkApp) => {
    if (installed?.has(a.id) && onOpenHome) onOpenHome(a.id);
    else if (!installed?.has(a.id) && onInstall) onInstall(a.id);
  };
  const pill = (id: string) => (installed?.has(id) ? "打开" : onInstall ? "获取" : "打开");
  const rows = apps.map((a) => (
    <div key={a.id} className="flex items-center gap-3 py-2">
      <AppGlyph a={a} size={54} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-[15px] font-semibold text-[#222]">{a.name}</p>
        <p className="truncate text-[12px] text-[#888]">{a.summary || "玩家用 kkapp 做的应用"}</p>
      </div>
      <button type="button" onClick={() => action(a)} className="shrink-0 rounded-full bg-[#e9e9ef] px-4 py-1.5 text-[13px] font-bold text-[#0a84ff]">{pill(a.id)}</button>
    </div>
  ));
  if (variant === "today") {
    return (
      <div className="overflow-hidden rounded-[18px] bg-gradient-to-br from-[#e8f3ff] to-[#f3fff8] p-4 shadow-[0_2px_20px_rgba(0,0,0,0.08)]">
        <p className="text-[12px] font-bold uppercase tracking-widest text-[#0a84ff]">玩家作品 · kkapp</p>
        <p className="text-[20px] font-extrabold leading-tight text-[#1b2a41]">自己做的应用</p>
        <div className="mt-3 space-y-1">{rows.slice(0, 4)}</div>
      </div>
    );
  }
  return (
    <>
      <p className="px-4 pb-0 pt-4 text-[18px] font-bold text-ink">玩家作品</p>
      <p className="px-4 text-[12.5px] text-ink-soft">kkapp 上架后可获取到主屏</p>
      <div className="mx-4 divide-y divide-black/[0.06]">{rows}</div>
    </>
  );
}

export function KkPlayerCenter() {
  const apps = usePlayerKkApps();
  return (
    <div className="space-y-2 p-3">
      {!apps.length && (
        <p className="py-12 text-center text-[13px] text-[#999]">
          还没有应用。
          <button type="button" className="mt-3 block w-full rounded-full px-4 py-2 text-[13px] font-bold text-white" style={{ background: MINT }} onClick={() => requestKkStudio()}>
            去应用商店做应用
          </button>
        </p>
      )}
      {apps.map((a) => (
        <button
          key={a.id}
          type="button"
          onClick={() => requestKkStudio(a.id)}
          className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left"
        >
          <AppGlyph a={a} size={42} />
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-[#222]">{a.name || "未命名"}</span>
          <span className="text-[11px] text-[#888]">{statusLabel(a)}</span>
        </button>
      ))}
    </div>
  );
}
