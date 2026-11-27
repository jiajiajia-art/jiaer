/**
 * 功能注释：opencc-js 体积大，禁止顶层静态 import；仅在繁体场景动态加载。
 * 未加载完成前转换函数原样返回简体，避免卡住首页。
 */

type Converter = (text: string) => string;

let toTraditional: Converter | null = null;
let loading: Promise<void> | null = null;

/**
 * 功能注释：识别繁体语言码。不引用 appLanguage，避免 Node ESM 测 chineseScript 时缺 .ts 后缀。
 */
function isTraditionalLanguage(raw?: string | null): boolean {
  const lower = String(raw || '').trim().replace(/_/g, '-').toLowerCase();
  return (
    lower === 'zh-tw'
    || lower === 'zh-hk'
    || lower === 'zh-mo'
    || lower === 'zh-hant'
    || lower.startsWith('zh-hant')
  );
}

/** 功能注释：动态拉取 OpenCC 并缓存简→繁转换器。 */
export function ensureOpenCcConverter(): Promise<void> {
  if (toTraditional) return Promise.resolve();
  loading ??= import('opencc-js')
    .then((OpenCC) => {
      toTraditional = OpenCC.Converter({ from: 'cn', to: 'tw' });
    })
    .catch((error) => {
      loading = null;
      throw error;
    });
  return loading;
}

export function convertSimplifiedToTraditional(text: string): string {
  if (!text) return text;
  if (!toTraditional) return text;
  return toTraditional(text);
}

/**
 * 功能注释：接口下发的中文（题材标签等）不在 i18n JSON 里；
 * 切到繁体时运行时转写，英文/简体保持原文。
 */
export function localizeChineseByLanguage(
  text: string,
  language?: string | null,
): string {
  if (!text || !isTraditionalLanguage(language)) return text;
  if (!toTraditional) {
    void ensureOpenCcConverter();
    return text;
  }
  return convertSimplifiedToTraditional(text);
}
