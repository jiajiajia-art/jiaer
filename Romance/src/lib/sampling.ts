export const SAMPLING_FIELDS = [
  { key: "temperature", label: "Temperature", min: 0, max: 2, step: 0.01, hint: "控制创作的随机程度。角色扮演可尝试 0.9–1.2。" },
  { key: "top_p", label: "Top P", min: 0, max: 1, step: 0.01, hint: "按累计概率缩小候选词范围。1 表示不限制。" },
  { key: "min_p", label: "Min P", min: 0, max: 1, step: 0.01, hint: "筛掉相对概率过低的词。0.05 表示门槛为最可能词概率的 5%。需模型支持。" },
  { key: "top_k", label: "Top K", min: 1, max: 500, step: 1, hint: "最多保留多少个候选词。需模型支持。" },
] as const;

export type Sampling = Partial<Record<(typeof SAMPLING_FIELDS)[number]["key"], number>>;
export const DEFAULT_SAMPLING = { temperature: 0.85, top_p: 0.95 };

const PLAY_TEMPERATURE = { story: 0.55, dialogue: 0.6, structured: 0.2, creative: 0.8 } as const;

export function withPlaySampling<T extends { sampling?: Sampling }>(
  config: T,
  task: keyof typeof PLAY_TEMPERATURE,
): T {
  return { ...config, sampling: { ...DEFAULT_SAMPLING, temperature: PLAY_TEMPERATURE[task] } };
}

export function resolveSampling(overrides?: Sampling): Sampling {
  const resolved: Sampling = { ...DEFAULT_SAMPLING };
  for (const { key, min, max, step } of SAMPLING_FIELDS) {
    const value = overrides?.[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= min && value <= max && (step !== 1 || Number.isInteger(value))) {
      resolved[key] = value;
    }
  }
  return resolved;
}
