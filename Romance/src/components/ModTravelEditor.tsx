import type { TransportMode, TravelContent } from "../worlds/star2005/content";

/* 模组编辑器 · 出行与交通：基础路程参数 + 出行方式列表 + 默认方式。
 * part="pace" 只渲染行动点与推进节奏（放在「时间与推进」，关掉交通系统也能配）；part="transport" 只渲染出行部分 */
const ICONS: [string, string][] = [["walk", "步行"], ["bike", "单车"], ["bus", "公交"], ["subway", "地铁"], ["taxi", "打车"], ["drive", "汽车"]];
// 公共交通票价：作者直接填（每趟固定）；旧数据由 基础车费×倍率 换算显示
const feeOf = (m: TransportMode, base: number) => m.fee ?? Math.round(base * m.fareMul);
const BASE: TravelContent = { minutesPerHop: 20, feePerHop: 20, energyPerHop: 6 };
const inp = "min-w-0 w-full rounded-lg border border-line bg-paper px-2 py-1 text-[12.5px] text-ink outline-none focus:border-jade";
const btn = "rounded-full border border-line bg-paper px-2.5 py-1 text-[11.5px] font-semibold text-ink transition hover:border-jade hover:text-jade disabled:opacity-40";

export default function ModTravelEditor({ value, rooms, onChange, part }: { value?: TravelContent; rooms: { id: string; name: string }[]; onChange: (v?: TravelContent) => void; part?: "pace" | "transport" }) {
  void rooms;
  const pace = part !== "transport", transport = part !== "pace";
  const t = { ...BASE, ...value };
  const modes = t.modes ?? [];
  // 功能注释：换地点 AP、推进叙事字数、叙事开关均内置；写入时剥掉字段，创作者界面不再配置
  const set = (p: Partial<TravelContent>) => {
    const next = { ...t, ...p };
    delete next.advanceStory;
    delete next.apPerMove;
    delete next.advanceWords;
    onChange(next);
  };
  const num = (v: string, min = 0) => Math.max(min, Number(v) || 0);
  // 功能注释：未配置出行方式时不拿写死预设冒充；默认选中 / 预览只读作者已加的条目
  const hasModes = modes.length > 0;
  const defaultModeLive = hasModes && t.defaultMode && modes.some((m) => m.id === t.defaultMode)
    ? t.defaultMode
    : "";
  const commitModes = (nextModes: TransportMode[]) => {
    const keepDefault = t.defaultMode && nextModes.some((m) => m.id === t.defaultMode) ? t.defaultMode : undefined;
    set({ modes: nextModes, defaultMode: keepDefault });
  };
  const setMode = (i: number, p: Partial<TransportMode>) => commitModes(modes.map((m, j) => (j === i ? { ...m, ...p } : m)));

  return (
    <div className="space-y-2">
      {/* 功能注释：行动点 + 推进节奏收成一张卡，先配额再定步长，避免两个控件各占一截 */}
      {pace && (() => {
        // 功能注释：日/周/月/年与「每次几个」并成一块；数量贴在当前选中单位旁，不再上下拆两段
        // 功能注释：AI/旧数据可能写入非法单位（如 "days"），归一为合法值，避免显示 undefined
        const unit = (["day", "week", "month", "year"] as const).includes(t.advanceUnit as never) ? t.advanceUnit! : "day";
        const unitLabel = ({ day: "天", week: "周", month: "个月", year: "年" } as const)[unit];
        const isDay = unit === "day";
        const amount = isDay ? (t.advanceDays ?? 1) : (t.advanceCount ?? 1);
        const amountMax = isDay ? 30 : 12;
        return (
          <div className="space-y-2 rounded-xl border border-line bg-paper-2/60 p-2.5">
            <div className="flex flex-wrap items-end gap-2">
              <label className="block min-w-[7.5rem] flex-1 basis-[7.5rem]">
                <span className="mb-1 block text-[11px] font-semibold text-ink-soft">每回合行动点</span>
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={t.apPerTurn ?? 10}
                  onChange={(e) => set({ apPerTurn: num(e.target.value, 1) })}
                  className={`${inp} font-semibold tabular-nums`}
                />
              </label>
              <p className="min-w-0 flex-[2] pb-1.5 text-[11px] leading-snug text-ink-soft">
                换地点、触发事件等会扣行动点；用完本回合就不能再行动。
              </p>
            </div>

            <div className="space-y-1.5 border-t border-line/70 pt-2">
              <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                <p className="text-[12px] font-bold text-ink">默认推进节奏</p>
                <span className="text-[10.5px] text-ink-soft">局内玩家仍可临时改</span>
              </div>
              <div className="flex flex-wrap items-stretch gap-1">
                {([["day", "日"], ["week", "周"], ["month", "月"], ["year", "年"]] as const).map(([u, l]) => {
                  const on = unit === u;
                  return (
                    <button
                      key={u}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => set({ advanceUnit: u === "day" ? undefined : u })}
                      className={`min-w-[3.25rem] flex-1 rounded-[6px] border px-1 py-2 text-center transition ${on ? "border-jade bg-jade/10 text-jade" : "border-line bg-paper text-ink hover:border-jade"}`}
                    >
                      <span className="block font-serif text-[16px] font-black leading-none">{l}</span>
                      <span className="mt-1 block text-[10px] text-ink-soft">按{l}</span>
                    </button>
                  );
                })}
              <label className="flex min-w-[7.5rem] flex-[1.2] items-center gap-1.5 rounded-[6px] border border-jade/35 bg-jade/5 px-2 py-1.5">
                <span className="shrink-0 text-[11px] text-ink-soft">每次</span>
                <input
                  type="number"
                  min={1}
                  max={amountMax}
                  aria-label={`每次推进（${unitLabel}）`}
                  value={amount}
                  onChange={(e) => {
                    const n = Math.min(amountMax, num(e.target.value, 1));
                    set(isDay ? { advanceDays: n } : { advanceCount: n });
                  }}
                  className={`${inp} !mt-0 max-w-[5rem] flex-1 text-center font-semibold tabular-nums`}
                />
                <span className="shrink-0 text-[12px] font-semibold text-jade">{unitLabel}</span>
              </label>
              </div>
              <p className="text-[11px] leading-relaxed text-ink-soft">
                点一次推进{" "}
                <b className="text-jade">{isDay ? `${amount} 天` : `${amount} ${unitLabel}`}</b>
                ，期间逐日结算日程；遇到周结算或结局会停下。
              </p>
            </div>
          </div>
        );
      })()}

      {transport && <>
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[12px] font-bold text-ink">出行方式 <span className="font-normal text-ink-soft">{modes.length ? `${modes.length} 种` : "未配置 · 玩家只会看到「前往」"}</span></p>
        </div>
        {modes.map((m, i) => (
          <div key={i} className="space-y-1.5 rounded-xl border border-line bg-paper-2 p-2">
            <div className="flex gap-1.5">
              <select className={`${inp} !w-20 shrink-0`} value={m.icon ?? m.id} onChange={(e) => setMode(i, { icon: e.target.value })} aria-label="图标">
                {ICONS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}
              </select>
              <input className={`${inp} ${String(m.label ?? "").trim() ? "" : "!border-danger"}`} value={String(m.label ?? "")} placeholder="名称" onChange={(e) => setMode(i, { label: e.target.value })} />
              <button className={`${btn} shrink-0`} onClick={() => commitModes(modes.filter((_, j) => j !== i))} aria-label="删除">×</button>
            </div>
            <input className={inp} value={String(m.note ?? "")} placeholder="一句说明（如：便宜但要等）" onChange={(e) => setMode(i, { note: e.target.value })} />
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {!m.ownCar && <label className="text-[11px] text-ink-soft">票价（¥ / 趟）<input type="number" min={0} value={feeOf(m, t.feePerHop)} onChange={(e) => setMode(i, { fee: num(e.target.value) })} className={`${inp} mt-0.5`} /></label>}
              <label className="col-span-2 flex items-center gap-1.5 self-end pb-1 text-[11.5px] text-ink-soft sm:col-span-1">
                <input type="checkbox" checked={!!m.ownCar} onChange={(e) => setMode(i, { ownCar: e.target.checked || undefined })} className="accent-[var(--jade)]" />需要自有座驾
              </label>
            </div>
          </div>
        ))}
        <button className={btn} onClick={() => commitModes([...modes, { id: `m${Date.now().toString(36).slice(-4)}`, label: "", fareMul: 0, timeMul: 1, fee: 0, note: "", icon: "walk" }])}>＋ 添加出行方式</button>
      </div>

      {hasModes ? (
        <>
          <div className="grid grid-cols-1 gap-1.5">
            <label className="text-[11px] text-ink-soft">默认选中
              <select
                className={`${inp} mt-0.5`}
                value={defaultModeLive}
                onChange={(e) => set({ defaultMode: e.target.value || undefined })}
              >
                <option value="">自动</option>
                {modes.filter((m) => !m.ownCar).map((m) => <option key={m.id} value={m.id}>{m.label || m.id}</option>)}
              </select>
            </label>
          </div>
          <div className="rounded-xl bg-jade/6 px-3 py-2 text-[11.5px] leading-relaxed text-ink-soft">
            <b className="text-jade">预览 · 每趟：</b>
            {modes.map((m) => `${m.label || "?"} ${m.ownCar ? "自有·免费" : feeOf(m, t.feePerHop) ? `¥${feeOf(m, t.feePerHop)}` : "免费"}`).join("　")}
          </div>
        </>
      ) : null}
      </>}
    </div>
  );
}
