import { useGame } from "../store/gameCtx";
import { defaultWorldRules } from "../game/data";
import { getWorldRuleDims, useMods } from "../mods/registry";
import { ScopeBanner } from "./EditorKit";
import type { WorldRules } from "../lib/types";

/**
 * 功能注释：世界规则选择——开局与局内共用。
 * 文案：标题与 hint 同一行；选项说明放按钮 title，不再在胶囊下另起一段。
 */
export function WorldRuleCards({ rules, onChange }: { rules: WorldRules; onChange: (r: WorldRules) => void; female?: boolean; compact?: boolean }) {
  // 功能注释：AI 脏 worldRules 可能含 null/缺 options；一律收成可渲染维度
  const rawDims = getWorldRuleDims();
  const dims = (Array.isArray(rawDims) ? rawDims : [])
    .filter((d): d is NonNullable<typeof d> => !!d && typeof d === "object" && Array.isArray(d.options) && d.options.length > 0);
  if (!dims.length) {
    return <p className="py-4 text-center text-[12.5px] text-ink-soft">当前世界观没有定义规则维度。</p>;
  }
  const choiceMap = rules?.choices && typeof rules.choices === "object" ? rules.choices : {};
  // 功能注释：展示以 choices 为准；enabled 只标记「相对默认有改动」，不遮盖已选项
  const curOf = (id: string, def: string) => {
    const v = choiceMap[id];
    return typeof v === "string" && v.trim() ? v : def;
  };
  const pick = (dim: string, opt: string) => {
    const choices = { ...Object.fromEntries(dims.map((d) => [d.id, curOf(d.id, d.def)])), [dim]: opt };
    onChange({ enabled: dims.some((d) => choices[d.id] !== d.def), choices });
  };

  return (
    <div className="divide-y divide-line/40" data-world-rule-cards="1">
      {dims.map((d) => {
        const options = d.options;
        const cur = curOf(d.id, d.def);
        return (
          <div key={d.id} className="py-3 first:pt-0 last:pb-0">
            <div className="mb-2 flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <h4 className="shrink-0 text-[13px] font-bold text-ink">{d.label}</h4>
              {d.hint ? <p className="min-w-0 flex-1 text-[11px] leading-snug text-ink-soft">{d.hint}</p> : null}
            </div>
            <div role="radiogroup" aria-label={d.label} className="flex flex-wrap gap-1.5">
              {options.map((o) => {
                if (!o) return null;
                const on = !!o.id && o.id === cur;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    title={o.desc || o.label}
                    onClick={() => pick(d.id, o.id)}
                    className={`rounded-full px-3 py-1.5 text-[12.5px] transition ${
                      on
                        ? "bg-[var(--coral)] font-semibold text-white shadow-[0_6px_16px_-8px_color-mix(in_srgb,var(--coral)_70%,transparent)]"
                        : "bg-ink/[0.04] font-medium text-ink hover:bg-ink/[0.07]"
                    }`}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            {options.find((o) => o?.id === cur)?.desc ? <p className="mt-2 text-[11px] leading-snug text-ink-soft">{options.find((o) => o?.id === cur)?.desc}</p> : null}
          </div>
        );
      })}
    </div>
  );
}

/* 游戏内（☰ 菜单）世界规则设置 */
export default function WorldRulesPanel() {
  const { game, setWorldRules } = useGame();
  useMods();
  if (!game) return null;
  const wr = game.worldRules ?? defaultWorldRules();

  return (
    <div className="space-y-3">
      <ScopeBanner scope="save">只改本档；点选后表白、婚礼、离婚等立刻按规则结算。</ScopeBanner>
      <WorldRuleCards rules={wr} onChange={setWorldRules} />
      {wr.enabled && (
        <button
          type="button"
          onClick={() => setWorldRules(defaultWorldRules())}
          className="w-full py-2 text-[12.5px] font-medium text-ink-soft transition hover:text-ink"
        >
          恢复默认规则
        </button>
      )}
    </div>
  );
}
