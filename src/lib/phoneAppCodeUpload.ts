/**
 * Phone app upload code = kkapp@1 declarative JSON config (not arbitrary scripts).
 * Platform forbids script.eval; button effects settle via engine onto game metrics / c:attrs / rel / flags.
 * Metric ids are per-world: only keys declared by that romance draft (workMetricKeys) count.
 */
import {
  collectKkAppMetrics,
  normalizeKkApp,
  validateKkApp,
  type KkAppSpec,
  type KkAppType,
} from '../../Romance/src/mods/kkmod/phoneApp.ts';
import { stringifyPhoneAppSpec } from './phoneAppAiChat';
import { workMetricKeys } from '../../Romance/src/lib/gameRulePresets.ts';

/** Optional display labels for engine metric ids when a world declares them. */
export const PHONE_APP_KNOWN_FIELD_LABELS: Record<string, string> = {
  money: '金钱',
  stress: '压力',
  energy: '精力',
  fame: '名气',
  reputation: '口碑',
  works: '作品数',
};

/** @deprecated Prefer world-declared fields; kept as label catalog alias. */
export const PHONE_APP_BUILTIN_FIELDS = (Object.keys(PHONE_APP_KNOWN_FIELD_LABELS) as string[]).map((id) => ({
  id,
  label: PHONE_APP_KNOWN_FIELD_LABELS[id],
}));

export type WorldGameField = { id: string; label: string };

const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

const ENGINE_METRIC_RE = /^(money|stress|energy|fame|reputation|works)$/i;

/** Normalize creator-entered field id -> money | c:xxx. Does not assert the world owns it. */
export function normalizeGameFieldId(raw: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (ENGINE_METRIC_RE.test(s)) return s.toLowerCase();
  const id = s.replace(/^c:/i, '').replace(/[^a-z0-9_]/gi, '').toLowerCase();
  return id ? `c:${id}` : null;
}

/** Dig romance draft /content payload for ModContent used by workMetricKeys. */
export function unwrapRomanceModContent(raw: unknown): {
  attrs?: { id: string; label?: string }[];
  metaLabels?: Record<string, string | undefined>;
  startMoney?: number;
  moneyLabel?: string;
} | null {
  if (!isRec(raw)) return null;
  let content: Record<string, unknown> | null = null;
  if (isRec(raw.mod) && isRec((raw.mod as Record<string, unknown>).content)) {
    content = (raw.mod as Record<string, unknown>).content as Record<string, unknown>;
  } else if (isRec(raw.content)) {
    content = raw.content as Record<string, unknown>;
  } else if (
    Array.isArray(raw.customAttrs)
    || isRec(raw.stats)
    || raw.moneyLabel != null
    || raw.startMoney != null
  ) {
    content = raw;
  }
  if (!content) return null;

  const attrsSrc = Array.isArray(content.customAttrs) ? content.customAttrs : [];
  const attrs = attrsSrc
    .filter(isRec)
    .map((a) => ({
      id: String(a.id || '').trim(),
      label: String(a.label || a.name || '').trim() || undefined,
    }))
    .filter((a) => a.id);

  const stats = isRec(content.stats) ? content.stats : null;
  const metaRaw = stats && isRec(stats.metaLabels) ? stats.metaLabels : null;
  const metaLabels: Record<string, string | undefined> | undefined = metaRaw
    ? Object.fromEntries(
      Object.entries(metaRaw).map(([k, v]) => [k, typeof v === 'string' ? v : undefined]),
    )
    : undefined;

  const moneyLabel = typeof content.moneyLabel === 'string' ? content.moneyLabel : undefined;
  const startMoney = typeof content.startMoney === 'number' ? content.startMoney : undefined;

  return { attrs, metaLabels, startMoney, moneyLabel };
}

/** Fields this world actually declared — same rules as workMetricKeys + display labels. */
export function extractWorldGameFields(raw: unknown): WorldGameField[] {
  const work = unwrapRomanceModContent(raw);
  if (!work) return [];
  const keys = workMetricKeys(work);
  const attrLabel = new Map((work.attrs || []).map((a) => [`c:${a.id}`, a.label || a.id]));
  return keys.map((id) => {
    if (id.startsWith('c:')) {
      return { id, label: attrLabel.get(id) || id.slice(2) };
    }
    if (id === 'money') {
      const ml = String(work.moneyLabel || '').trim();
      return { id, label: ml || PHONE_APP_KNOWN_FIELD_LABELS.money || id };
    }
    const renamed = String(work.metaLabels?.[id] || '').trim();
    return { id, label: renamed || PHONE_APP_KNOWN_FIELD_LABELS[id] || id };
  });
}

export function parsePhoneAppCodeUpload(
  rawText: string,
  fallbackType: KkAppType = 'browse',
  fallbackName = '应用',
): { ok: true; spec: KkAppSpec; text: string; metrics: string[] } | { ok: false; error: string } {
  void fallbackName;
  const text = String(rawText || '').trim();
  if (!text) return { ok: false, error: '空文件' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '不是合法 JSON（kkapp@1 或 phone_app 包）' };
  }

  let candidate: unknown = parsed;
  if (isRec(parsed)) {
    if (isRec(parsed.content)) candidate = parsed.content;
    else if (isRec(parsed.app)) candidate = parsed.app;
    else if (isRec(parsed.spec)) candidate = parsed.spec;
    else if (
      isRec(parsed.payload)
      && isRec((parsed.payload as Record<string, unknown>).platformApp)
      && (parsed.payload as { platformApp: { content?: unknown } }).platformApp.content != null
    ) {
      candidate = (parsed.payload as { platformApp: { content: unknown } }).platformApp.content;
    }
  }

  const type = (isRec(candidate) && typeof candidate.type === 'string' ? candidate.type : fallbackType) as KkAppType;
  const norm = normalizeKkApp(candidate, type);
  if (!norm) return { ok: false, error: '无法解析为 kkapp@1' };
  const issues = validateKkApp(norm);
  if (issues.length) return { ok: false, error: issues.slice(0, 3).join('；') };

  const metrics = collectKkAppMetrics(norm);
  return {
    ok: true,
    spec: norm,
    text: stringifyPhoneAppSpec(norm),
    metrics,
  };
}

/** System-prompt line: ONLY the fields passed in (world-selected / used). Never force money/stress. */
export function buildGameFieldsPromptLine(fields: string[]): string {
  const list = Array.from(new Set(
    fields.map((f) => normalizeGameFieldId(f)).filter((x): x is string => !!x),
  ));
  if (!list.length) {
    return [
      '游戏字段：本作品尚未声明可用指标。禁止假设 money/stress 等内置指标一定存在；若无字段可用，不要在 effects 里改数值。',
    ].join('\n');
  }
  return [
    '游戏字段（仅限以下本作品已声明指标；未列出的 money/stress 等禁用）：',
    list.map((id) => `- ${id}`).join('\n'),
    '按钮 action.effects 只能改上述 metric（或 flag/rel）；花费类用 {"metric":"money","delta":-数额} 且 when 检查余额（仅当 money 在列表中）。',
    '自定义属性写 {"metric":"c:xxx","delta":n}。',
    '禁止假设每个游戏都有金钱或压力。',
  ].join('\n');
}