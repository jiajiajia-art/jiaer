export type WritingStylePresetGroupId = 'style' | 'viewpoint' | 'technique' | 'plot';

export type WritingStylePreset = {
  id: string;
  label: string;
  group: WritingStylePresetGroupId;
  hint?: string;
};

export const WRITING_STYLE_GROUP_LABELS: Record<WritingStylePresetGroupId, string> = {
  style: '文风',
  viewpoint: '视角',
  technique: '描写手法',
  plot: '剧情指导',
};

/** 功能注释：玩家 / 创作者默认文风预设同时最多启用 3 个 */
export const WRITING_STYLE_TOGGLE_MAX = 3;

export const WRITING_PACE_OPTIONS = Object.freeze([
  { id: 'slow' as const, label: '慢' },
  { id: 'medium' as const, label: '中' },
  { id: 'fast' as const, label: '快' },
]);

export function groupWritingStylePresets(
  presets: readonly WritingStylePreset[],
): Record<WritingStylePresetGroupId, WritingStylePreset[]> {
  const groups: Record<WritingStylePresetGroupId, WritingStylePreset[]> = {
    style: [],
    viewpoint: [],
    technique: [],
    plot: [],
  };
  for (const preset of presets) groups[preset.group].push(preset);
  return groups;
}

/** 功能注释：去重并截断到上限，开局默认 / 校验 / 切换共用 */
export function clampWritingStyleIds(
  ids: unknown,
  max = WRITING_STYLE_TOGGLE_MAX,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of Array.isArray(ids) ? ids : []) {
    const id = String(raw ?? '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= max) break;
  }
  return out;
}

/**
 * 功能注释：开关单个文风预设。
 * 打开时若已满 max 则保持原列表（调用方可提示）；关闭始终允许。
 */
export function toggleWritingStyleId(
  toggles: string[],
  id: string,
  on: boolean,
  max = WRITING_STYLE_TOGGLE_MAX,
): string[] {
  const clean = clampWritingStyleIds(toggles, max);
  const key = String(id || '').trim();
  if (!key) return clean;
  if (!on) return clean.filter((x) => x !== key);
  if (clean.includes(key)) return clean;
  if (clean.length >= max) return clean;
  return [...clean, key];
}

/** 功能注释：把已选 id 转成可读标签（未知 id 回退为原 id） */
export function writingStyleLabels(
  ids: readonly string[] | null | undefined,
  presets: readonly Pick<WritingStylePreset, 'id' | 'label'>[],
): string[] {
  const map = new Map(presets.map((p) => [p.id, p.label]));
  return clampWritingStyleIds(ids).map((id) => map.get(id) || id);
}

/** 功能注释：折叠摘要 / 当前选中文案 */
export function writingStyleSummary(
  ids: readonly string[] | null | undefined,
  presets: readonly Pick<WritingStylePreset, 'id' | 'label'>[],
  empty = '未选择',
): string {
  const labels = writingStyleLabels(ids, presets);
  if (!labels.length) return empty;
  return labels.join(' · ');
}
