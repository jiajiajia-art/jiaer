/**
 * 手机应用实时预览宿主（/romance/?kkappPreview=1）：
 * 平台创作页用 iframe 嵌入，postMessage 推送 {type:"kkapp-preview", spec, name}；
 * 用与游戏内完全相同的 KkAppView 渲染，机身外壳对齐局内 Phone / PhoneAppsEditor（钛金中框 + 状态栏 + Home 条）。
 * 数值走沙盒，不读写任何存档。
 */
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { KkAppView, type KkAppRuntime } from "./KkAppRenderer";
import { frameById } from "../Phone";
import { collectKkAppMetrics, kkSandboxApply, kkSandboxCond, kkSandboxInit, kkSandboxRead, normalizeKkApp, type KkAppSpec, type KkSandbox } from "../../mods/kkmod/phoneApp";

export const KKAPP_PREVIEW_QUERY = "kkappPreview";
export const isKkAppPreviewRoute = () => {
  try { return new URLSearchParams(location.search).get(KKAPP_PREVIEW_QUERY) === "1"; } catch { return false; }
};

const METRIC_LABEL: Record<string, string> = { money: "金钱", stress: "压力", energy: "行动力", fame: "名气", reputation: "口碑", works: "作品" };
const labelOf = (m: string) => METRIC_LABEL[m] ?? (m.startsWith("c:") ? m.slice(2) : m);

const IOS_VARS: CSSProperties = {
  ["--ink" as string]: "#181818",
  ["--ink-soft" as string]: "#8a8a8e",
  fontFamily:
    '-apple-system, BlinkMacSystemFont, "SF Pro Text", "PingFang SC", "Hiragino Sans GB", "Helvetica Neue", "Microsoft YaHei", sans-serif',
  colorScheme: "light",
  WebkitFontSmoothing: "antialiased",
};

function SignalBars() {
  return (
    <svg width="17" height="11" viewBox="0 0 17 11" fill="currentColor" aria-hidden>
      <rect x="0" y="7" width="3" height="4" rx="1" />
      <rect x="4.5" y="5" width="3" height="6" rx="1" />
      <rect x="9" y="2.5" width="3" height="8.5" rx="1" />
      <rect x="13.5" y="0" width="3" height="11" rx="1" />
    </svg>
  );
}
function WifiGlyph() {
  return (
    <svg width="16" height="12" viewBox="0 0 16 12" fill="currentColor" aria-hidden>
      <path d="M8 2.2c2.6 0 5 1 6.7 2.7l-1.5 1.5A7.3 7.3 0 0 0 8 4.3 7.3 7.3 0 0 0 2.8 6.4L1.3 4.9A9.4 9.4 0 0 1 8 2.2Z" />
      <path d="M8 6c1.4 0 2.7.5 3.6 1.5L8 11 4.4 7.5A5.1 5.1 0 0 1 8 6Z" />
    </svg>
  );
}
function BatteryGlyph() {
  return (
    <svg width="26" height="12" viewBox="0 0 26 12" aria-hidden>
      <rect x="0.5" y="0.5" width="22" height="11" rx="3" fill="none" stroke="currentColor" strokeOpacity="0.5" />
      <rect x="2" y="2" width="18" height="8" rx="1.5" fill="currentColor" />
      <rect x="24" y="3.5" width="1.5" height="5" rx="0.75" fill="currentColor" fillOpacity="0.5" />
    </svg>
  );
}

export default function KkAppPreviewHost() {
  const [spec, setSpec] = useState<KkAppSpec | null>(null);
  const [name, setName] = useState("应用预览");
  const [box, setBox] = useState<KkSandbox>(() => kkSandboxInit(null));
  const [runs, setRuns] = useState<Record<string, number>>({});
  const [viewKey, setViewKey] = useState(0);
  const frame = frameById("titanium");

  useEffect(() => {
    const onMsg = (e: MessageEvent) => {
      if (e.origin !== location.origin) return;
      const d = e.data as { type?: string; spec?: unknown; name?: string } | null;
      if (!d || d.type !== "kkapp-preview") return;
      const next = normalizeKkApp(d.spec);
      setSpec(next);
      if (typeof d.name === "string" && d.name.trim()) setName(d.name.trim());
      // 功能注释：新出现的属性补进沙盒，已调过的数值保留
      setBox((b) => {
        const init = kkSandboxInit(next);
        return { ...init, metrics: { ...init.metrics, ...b.metrics }, ap: b.ap ?? init.ap };
      });
    };
    window.addEventListener("message", onMsg);
    window.parent?.postMessage({ type: "kkapp-preview-ready" }, location.origin);
    return () => window.removeEventListener("message", onMsg);
  }, []);

  const rt: KkAppRuntime = useMemo(() => ({
    ready: true,
    day: box.day,
    read: (m) => kkSandboxRead(box, m),
    condsOk: (conds) => !conds?.length || conds.every((c) => kkSandboxCond(c, box)),
    lastRun: (id) => runs[id] ?? 0,
    apLeft: () => box.ap,
    apply: (a, id) => {
      const apCost = Math.max(0, Math.floor(Number(a.apCost) || 0));
      if (apCost > 0 && box.ap < apCost) return [];
      let nextBox = box;
      const changes: string[] = [];
      if (apCost > 0) {
        nextBox = { ...box, ap: Math.max(0, box.ap - apCost) };
        changes.push(`行动点 -${apCost}`);
      }
      const settled = kkSandboxApply(a.effects ?? [], nextBox, labelOf);
      nextBox = settled.next;
      changes.push(...settled.changes);
      setBox(nextBox);
      if (a.once || a.cooldownDays || a.storyBridge || apCost > 0 || a.timeMin) {
        setRuns((r) => ({ ...r, [id]: box.day + 1 }));
      }
      return changes;
    },
  }), [box, runs]);

  const reset = () => { setBox(kkSandboxInit(spec)); setRuns({}); setViewKey((k) => k + 1); };
  // 预览面板只展示当前应用实际引用的指标，避免每个应用都出现一整套默认属性。
  const metrics = spec ? collectKkAppMetrics(spec) : [];
  const clock = useMemo(() => {
    const d = new Date();
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, "0")}`;
  }, [viewKey, spec]);

  return (
    <div className="flex min-h-screen flex-col items-center gap-3 bg-[#e8eaef] px-3 py-5 text-[#181818]">
      <div className="w-full max-w-[300px]" style={IOS_VARS}>
        <div
          className="phone-frame relative mx-auto aspect-[9/19.5] w-full max-h-[680px] overflow-hidden rounded-[3.2rem] p-[5px]"
          style={{ background: frame.frame }}
          data-phone-frame="1"
          data-kkapp-preview-phone="1"
        >
          <span className="phone-btn absolute -left-[3px] top-[15%] h-8 w-[3px] rounded-l" style={{ background: frame.btn }} />
          <span className="phone-btn absolute -left-[3px] top-[23%] h-14 w-[3px] rounded-l" style={{ background: frame.btn }} />
          <span className="phone-btn absolute -left-[3px] top-[33%] h-14 w-[3px] rounded-l" style={{ background: frame.btn }} />
          <span className="phone-btn absolute -right-[3px] top-[27%] h-20 w-[3px] rounded-r" style={{ background: frame.btn }} />

          <div className="relative h-full min-h-0 overflow-hidden rounded-[2.95rem]">
            <div className="phone-os relative isolate flex h-full flex-col overflow-hidden bg-white ring-1 ring-white/5">
              <div className="relative flex shrink-0 items-center justify-between px-6 pb-1 pt-3 text-[12px] font-semibold tracking-[-0.01em] text-black/80">
                <span className="tabular-nums tracking-tight">{clock}</span>
                <span className="dynamic-island absolute left-1/2 top-2 h-[22px] w-[78px] -translate-x-1/2" aria-hidden />
                <div className="flex items-center gap-1.5">
                  <SignalBars />
                  <WifiGlyph />
                  <BatteryGlyph />
                </div>
              </div>

              <div id="phone-app-root" className="relative min-h-0 flex-1 overflow-hidden">
                {spec ? (
                  <KkAppView key={viewKey} name={name} spec={spec} rt={rt} onBack={() => setViewKey((k) => k + 1)} />
                ) : (
                  <p className="px-6 pt-24 text-center text-[13px] leading-relaxed text-black/45">
                    在左侧对话生成或填写应用配置后，这里实时显示效果
                  </p>
                )}
              </div>

              <div className="relative z-30 flex h-6 shrink-0 items-center justify-center">
                <button
                  type="button"
                  aria-label="回桌面"
                  onClick={() => setViewKey((k) => k + 1)}
                  className="block h-[5px] w-32 rounded-full bg-black/35 transition active:scale-95"
                />
              </div>

              <div
                className="pointer-events-none absolute inset-0 z-[60] rounded-[2.4rem]"
                style={{ background: "linear-gradient(125deg, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 14%, transparent 34%, transparent 100%)" }}
              />
              <div className="pointer-events-none absolute inset-0 z-[60] rounded-[2.4rem] shadow-[inset_0_0_1px_1px_rgba(255,255,255,0.08)]" />
            </div>
          </div>
        </div>
      </div>

      {metrics.length > 0 && (
        <section className="w-full max-w-[300px] rounded-2xl bg-white px-3 py-2.5 shadow-sm" aria-label="沙盒数值">
          <div className="mb-1.5 flex items-center gap-2">
            <b className="text-[12.5px]">沙盒数值</b>
            <span className="text-[11px] text-black/45">第 {box.day} 天 · 不写存档</span>
            <button type="button" onClick={() => setBox({ ...box, day: box.day + 1 })} className="ml-auto rounded-full border border-black/10 px-2 py-0.5 text-[11px]">过一天</button>
            <button type="button" onClick={reset} className="rounded-full border border-black/10 px-2 py-0.5 text-[11px]">重置</button>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {metrics.map((m) => (
              <label key={m} className="flex items-center gap-1.5 rounded-lg bg-[#f2f2f7] px-2 py-1 text-[11.5px]">
                <span className="min-w-0 flex-1 truncate">{labelOf(m)}</span>
                <input
                  type="number"
                  value={box.metrics[m]}
                  onChange={(e) => setBox({ ...box, metrics: { ...box.metrics, [m]: Number(e.target.value) || 0 } })}
                  className="w-16 rounded bg-white px-1 py-0.5 text-right tabular-nums outline-none"
                  aria-label={labelOf(m)}
                />
              </label>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
