/**
 * 功能注释：翻译缺失时禁止把内部 i18n key 展示给用户，回退到可读中文（或调用方传入的 fallback）。
 */

const HASH_KEY_TAIL = /\.s[0-9a-f]{6,}$/i;
const DOTTED_NAMESPACE =
  /^(gameSettingEditor|createGame|galgameUi|common|adminUi|operator)\.[A-Za-z0-9_.]+$/;

/** 功能注释：判断字符串是否像未翻译的 key（含 hashed 尾缀、重复 charactersPanel 等） */
export function looksLikeMissingI18nKey(value: string): boolean {
  const text = String(value ?? '').trim();
  if (!text) return true;
  if (HASH_KEY_TAIL.test(text)) return true;
  if (text.includes('charactersPanel.charactersPanel')) return true;
  if (DOTTED_NAMESPACE.test(text)) return true;
  return false;
}

type TranslateFn = (key: string, options?: Record<string, unknown>) => string;

/**
 * 功能注释：优先用 i18n；缺 key / 回传 key 自身 / 像内部路径时，一律用 fallback。
 */
export function tOrFallback(
  t: TranslateFn,
  key: string,
  fallback: string,
  options?: Record<string, unknown>,
): string {
  const fb = String(fallback ?? '').trim() || '—';
  try {
    const raw = t(key, { defaultValue: fb, ...(options || {}) });
    const out = String(raw ?? '').trim();
    if (!out || out === key || looksLikeMissingI18nKey(out)) return fb;
    return out;
  } catch {
    return fb;
  }
}
