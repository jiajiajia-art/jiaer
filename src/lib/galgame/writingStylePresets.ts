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

export function toggleWritingStyleId(toggles: string[], id: string, on: boolean): string[] {
  const set = new Set((toggles || []).map((t) => String(t).trim()).filter(Boolean));
  if (on) set.add(id);
  else set.delete(id);
  return [...set];
}
