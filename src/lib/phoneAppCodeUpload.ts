/**
 * Phone app upload code = kkapp@1 declarative JSON config (not arbitrary scripts).
 * Platform forbids script.eval; button effects settle via engine onto game metrics / c:attrs / rel / flags.
 */
import {
  collectKkAppMetrics,
  normalizeKkApp,
  validateKkApp,
  type KkAppSpec,
  type KkAppType,
} from '../../Romance/src/mods/kkmod/phoneApp.ts';
import { stringifyPhoneAppSpec } from './phoneAppAiChat';

export const PHONE_APP_BUILTIN_FIELDS = [
  { id: 'money', label: '金钱' },
  { id: 'stress', label: '压力' },
  { id: 'energy', label: '精力' },
  { id: 'fame', label: '名气' },
  { id: 'reputation', label: '口碑' },
  { id: 'works', label: '作品数' },
] as const;

const isRec = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Normalize creator-entered custom attr id -> c:xxx */
export function normalizeGameFieldId(raw: string): string | null {
  const s = String(raw || '').trim();
  if (!s) return null;
  if (/^(money|stress|energy|fame|reputation|works)$/i.test(s)) return s.toLowerCase();
  const id = s.replace(/^c:/i, '').replace(/[^a-z0-9_]/gi, '').toLowerCase();
  return id ? `c:${id}` : null;
}

export function parsePhoneAppCodeUpload(
  rawText: string,
  fallbackType: KkAppType = 'browse',
  _fallbackName = '应用',
): { ok: true; spec: KkAppSpec; text: string; metrics: string[] } | { ok: false; error: string } {
  const text = String(rawText || '').trim();
  if (!text) return { ok: false, error: '文件是空的' };

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: '只支持 JSON 配置（kkapp@1），不支持任意脚本文件' };
  }

  let candidate: unknown = parsed;
  if (isRec(parsed)) {
    if (isRec(parsed.content)) candidate = parsed.content;
    else if (isRec(parsed.app)) candidate = parsed.app;
    else if (isRec(parsed.spec)) candidate = parsed.spec;
    else if (isRec(parsed.payload) && isRec(parsed.payload.platformApp) && parsed.payload.platformApp.content != null) {
      candidate = parsed.payload.platformApp.content;
    }
  }

  const type = (isRec(candidate) && typeof candidate.type === 'string' ? candidate.type : fallbackType) as KkAppType;
  const norm = normalizeKkApp(candidate, type);
  if (!norm) return { ok: false, error: '不是有效的 kkapp@1 配置' };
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

/** System-prompt line: which game fields this app may settle */
export function buildGameFieldsPromptLine(fields: string[]): string {
  const list = Array.from(new Set([
    ...PHONE_APP_BUILTIN_FIELDS.map((f) => f.id),
    ...fields.map((f) => normalizeGameFieldId(f)).filter((x): x is string => !!x),
  ]));
  return [
    '本应用必须作用到玩家正在玩的游戏：按钮 / 列表项的 action.effects 请优先使用这些 metric（自定义属性写 c:<id>）：',
    list.map((id) => `- ${id}`).join('\n'),
    '花钱用 {"metric":"money","delta":-数额} 并配 when 检查余额；改自定义属性用 {"metric":"c:xxx","delta":n}。',
    '预览与局内都走同一套结算；不要发明脚本或网络请求。',
  ].join('\n');
}
