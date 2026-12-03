/**
 * 功能注释：文风预设多选芯片（最多 3）。
 * 玩家设置与模组编辑器「默认预设」共用；已选项显示「已选」标记。
 */
import { useEffect, useMemo, useState } from "react";
import { writingStylePresetsApi } from "../../../src/api/galgame/writingStylePresets";
import {
  WRITING_STYLE_TOGGLE_MAX,
  toggleWritingStyleId,
  writingStyleSummary,
  type WritingStylePreset,
} from "../../../src/lib/galgame/writingStylePresets";
import { useAuthStore } from "../../../src/store/useAuthStore";

type Props = {
  value: string[] | undefined;
  onChange: (next: string[]) => void;
  disabled?: boolean;
  /** 功能注释：折叠摘要旁额外说明；缺省=玩家局内文案 */
  hint?: string;
};

export default function WritingStylePresetPicker({
  value,
  onChange,
  disabled = false,
  hint = "最多选 3 个。已选项会标出「已选」；从下一回合起影响剧情生成。",
}: Props) {
  const authToken = useAuthStore((state) => state.user?.token);
  const [presets, setPresets] = useState<WritingStylePreset[]>([]);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "error">("idle");
  const [retry, setRetry] = useState(0);
  const selected = value ?? [];
  const atMax = selected.length >= WRITING_STYLE_TOGGLE_MAX;

  useEffect(() => {
    if (!authToken) {
      setPresets([]);
      setStatus("idle");
      return;
    }
    let current = true;
    setStatus("loading");
    writingStylePresetsApi.list(authToken).then((list) => {
      if (!current) return;
      setPresets(list);
      setStatus("ready");
    }).catch(() => {
      if (current) setStatus("error");
    });
    return () => { current = false; };
  }, [authToken, retry]);

  const summary = useMemo(
    () => writingStyleSummary(selected, presets, "未选择"),
    [selected, presets],
  );

  const toggle = (id: string, on: boolean) => {
    if (disabled) return;
    if (on && atMax && !selected.includes(id)) return;
    onChange(toggleWritingStyleId(selected, id, on));
  };

  if (!authToken) {
    return <p className="text-[12px] text-ink-soft">登录后可选择文风预设。</p>;
  }
  if (status === "loading") {
    return <p role="status" className="text-[12px] text-ink-soft">正在加载文风预设…</p>;
  }
  if (status === "error") {
    return (
      <div className="flex items-center gap-2 text-[12px] text-ink-soft">
        <span role="status">文风预设加载失败。</span>
        <button type="button" className="ui-btn ui-btn-sm" onClick={() => setRetry((n) => n + 1)}>重试</button>
      </div>
    );
  }
  if (!presets.length) {
    return <p className="text-[12px] text-ink-soft">暂无已启用的文风预设。</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-paper/40 px-3 py-2">
        <span className="text-[11px] font-bold tracking-[0.18em] text-ink-soft">已选</span>
        <span className="h-3 w-px bg-line" />
        <span className="min-w-0 text-[12px] font-semibold text-jade-deep">{summary}</span>
        <span className="ml-auto text-[11px] text-ink-soft">{selected.length}/{WRITING_STYLE_TOGGLE_MAX}</span>
      </div>
      <p className="text-[11.5px] leading-relaxed text-ink-soft">{hint}</p>
      {atMax && (
        <p className="text-[11.5px] text-ink-soft">已达上限，取消一项后再选其他预设。</p>
      )}
      <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
        {presets.map((preset) => {
          const on = selected.includes(preset.id);
          const locked = !on && atMax;
          return (
            <button
              key={preset.id}
              type="button"
              aria-pressed={on}
              disabled={disabled || locked}
              onClick={() => toggle(preset.id, !on)}
              className={`rounded-xl border px-3 py-2 text-left text-[12px] transition ${
                on
                  ? "border-jade bg-jade/10 text-jade"
                  : locked
                    ? "cursor-not-allowed border-line bg-paper/40 text-ink-soft opacity-50"
                    : "border-line bg-paper text-ink-soft hover:border-jade/60"
              }`}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="block min-w-0 font-semibold text-ink">{preset.label}</span>
                {on ? (
                  <span className="shrink-0 rounded-full bg-jade/15 px-1.5 py-0.5 text-[10px] font-bold text-jade-deep">已选</span>
                ) : null}
              </span>
              {preset.hint && <span className="mt-0.5 block text-[10.5px] opacity-75">{preset.hint}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
}
