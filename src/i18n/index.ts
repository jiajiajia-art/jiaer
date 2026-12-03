import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

/** 功能注释：仅同步打入简体；英/日按需动态分包，避免首页主包再塞近 1MB 文案 */
import zhTranslation from './locales/zh.json';
import { LANGUAGE } from '../config';
import {
  DEFAULT_APP_LANGUAGE,
  mapTranslationTree,
  normalizeAppLanguage,
  readStoredAppLanguage,
  type AppLanguageCode,
} from '../utils/appLanguage';

type LocaleCode = 'zh' | 'en' | 'ja';
/** 功能注释：各语言 JSON 字段未必完全对齐，动态包用宽类型承接 */
type LocaleBundle = Record<string, unknown>;
type LocaleModule = { default?: LocaleBundle } & LocaleBundle;

const localeLoaders: Record<LocaleCode, () => Promise<LocaleModule>> = {
  zh: async () => ({ default: zhTranslation as unknown as LocaleBundle }),
  en: () => import('./locales/en.json') as Promise<LocaleModule>,
  ja: () => import('./locales/ja.json') as Promise<LocaleModule>,
};

const localeLoadPromises = new Map<LocaleCode, Promise<void>>();

const initialLanguage: AppLanguageCode =
  normalizeAppLanguage(readStoredAppLanguage())
  ?? normalizeAppLanguage(LANGUAGE)
  ?? DEFAULT_APP_LANGUAGE;

function syncDocumentLanguage(code: string) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeAppLanguage(code);
  document.documentElement.lang = normalized === 'zh-TW' ? 'zh-Hant' : (normalized || 'zh');
}

/** 功能注释：把任意语言码归一到可加载的基础包 zh/en/ja（繁体基于简体转写） */
function resolveBaseLocale(code: string | null | undefined): LocaleCode {
  const normalized = normalizeAppLanguage(code) ?? DEFAULT_APP_LANGUAGE;
  if (normalized === 'en') return 'en';
  if (normalized === 'ja') return 'ja';
  return 'zh';
}

/**
 * 功能注释：确保基础语言包已注册；en/ja 走动态 import，zh 用首屏同步包。
 */
export async function ensureBaseLocaleResources(code: string | null | undefined): Promise<LocaleCode> {
  const base = resolveBaseLocale(code);
  if (i18n.hasResourceBundle(base, 'translation')) {
    return base;
  }
  let pending = localeLoadPromises.get(base);
  if (!pending) {
    pending = (async () => {
      const mod = await localeLoaders[base]();
      const bundle = (mod.default ?? mod) as LocaleBundle;
      i18n.addResourceBundle(base, 'translation', bundle, true, true);
    })().catch((error) => {
      localeLoadPromises.delete(base);
      throw error;
    });
    localeLoadPromises.set(base, pending);
  }
  await pending;
  return base;
}

let zhTwReady: Promise<void> | null = null;

/**
 * 功能注释：按需加载 opencc 并注册 zh-TW 文案包，避免首屏同步打入 OpenCC。
 */
export function ensureTraditionalChineseResources(): Promise<void> {
  if (i18n.hasResourceBundle('zh-TW', 'translation')) {
    return Promise.resolve();
  }
  zhTwReady ??= (async () => {
    await ensureBaseLocaleResources('zh');
    const {
      convertSimplifiedToTraditional,
      ensureOpenCcConverter,
    } = await import('../utils/chineseScript');
    await ensureOpenCcConverter();
    const zhSource =
      (i18n.getResourceBundle('zh', 'translation') as typeof zhTranslation | undefined)
      ?? zhTranslation;
    const zhTWTranslation = mapTranslationTree(
      zhSource,
      convertSimplifiedToTraditional,
    ) as typeof zhTranslation;
    i18n.addResourceBundle('zh-TW', 'translation', zhTWTranslation, true, true);
  })().catch((error) => {
    zhTwReady = null;
    throw error;
  });
  return zhTwReady;
}

/**
 * 功能注释：切换语言前补齐对应文案包（含繁体转写）。
 */
export async function ensureLanguageResources(code: string | null | undefined): Promise<AppLanguageCode> {
  const normalized = normalizeAppLanguage(code) ?? DEFAULT_APP_LANGUAGE;
  // 功能注释：日语 fallbackLng 含 en，切 ja 时顺带备好英文包，避免缺 key 时回落失败
  if (normalized === 'ja') {
    await ensureBaseLocaleResources('en');
  }
  await ensureBaseLocaleResources(normalized);
  if (normalized === 'zh-TW') {
    await ensureTraditionalChineseResources();
  }
  return normalized;
}

i18n.use(initReactI18next).init({
  resources: {
    zh: {
      translation: zhTranslation,
    },
  },
  // 功能注释：先用简体挂好 i18n；prepareInitialLanguage 再切到用户语言并补包
  lng: 'zh',
  fallbackLng: {
    'zh-TW': ['zh'],
    ja: ['en', 'zh'],
    default: [DEFAULT_APP_LANGUAGE],
  },
  supportedLngs: ['zh', 'zh-TW', 'en', 'ja'],
  nonExplicitSupportedLngs: false,
  debug: false,
  interpolation: {
    escapeValue: false,
  },
});

const rawChangeLanguage = i18n.changeLanguage.bind(i18n);

/**
 * 功能注释：拦截所有 changeLanguage，先按需拉文案再切换，避免切英/日时整页 key 裸奔。
 */
i18n.changeLanguage = (async (lng, ...rest) => {
  const target = String(lng || DEFAULT_APP_LANGUAGE);
  await ensureLanguageResources(target);
  return rawChangeLanguage(target, ...rest);
}) as typeof i18n.changeLanguage;

i18n.on('languageChanged', (code) => {
  syncDocumentLanguage(code);
  if (normalizeAppLanguage(code) === 'zh-TW') {
    void ensureTraditionalChineseResources();
  }
});
syncDocumentLanguage('zh');

/**
 * 功能注释：启动时补齐用户语言（英/日/繁）再挂 React，避免首屏缺包或简繁闪烁。
 */
export async function prepareInitialLanguage(): Promise<void> {
  await ensureLanguageResources(initialLanguage);
  if (normalizeAppLanguage(i18n.language) !== initialLanguage) {
    await rawChangeLanguage(initialLanguage);
    syncDocumentLanguage(initialLanguage);
  }
}

export default i18n;
