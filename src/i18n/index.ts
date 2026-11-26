import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

import zhTranslation from './locales/zh.json';
import enTranslation from './locales/en.json';
import jaTranslation from './locales/ja.json';
import { LANGUAGE } from '../config';
import {
  DEFAULT_APP_LANGUAGE,
  mapTranslationTree,
  normalizeAppLanguage,
  readStoredAppLanguage,
  type AppLanguageCode,
} from '../utils/appLanguage';

const resources = {
  zh: {
    translation: zhTranslation,
  },
  en: {
    translation: enTranslation,
  },
  ja: {
    translation: jaTranslation,
  },
};

const initialLanguage: AppLanguageCode =
  normalizeAppLanguage(readStoredAppLanguage())
  ?? normalizeAppLanguage(LANGUAGE)
  ?? DEFAULT_APP_LANGUAGE;

function syncDocumentLanguage(code: string) {
  if (typeof document === 'undefined') return;
  const normalized = normalizeAppLanguage(code);
  document.documentElement.lang = normalized === 'zh-TW' ? 'zh-Hant' : (normalized || 'zh');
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
    const {
      convertSimplifiedToTraditional,
      ensureOpenCcConverter,
    } = await import('../utils/chineseScript');
    await ensureOpenCcConverter();
    const zhTWTranslation = mapTranslationTree(
      zhTranslation,
      convertSimplifiedToTraditional,
    ) as typeof zhTranslation;
    i18n.addResourceBundle('zh-TW', 'translation', zhTWTranslation, true, true);
  })().catch((error) => {
    zhTwReady = null;
    throw error;
  });
  return zhTwReady;
}

i18n.use(initReactI18next).init({
  resources,
  // 功能注释：繁体资源未就绪前先用简体，ensure 完成后再切 zh-TW
  lng: initialLanguage === 'zh-TW' ? 'zh' : initialLanguage,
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

i18n.on('languageChanged', (code) => {
  syncDocumentLanguage(code);
  if (normalizeAppLanguage(code) === 'zh-TW') {
    void ensureTraditionalChineseResources();
  }
});
syncDocumentLanguage(initialLanguage === 'zh-TW' ? 'zh' : initialLanguage);

/** 功能注释：启动时若用户已选繁体，先补齐文案再挂 React，避免整页简繁闪烁 */
export async function prepareInitialLanguage(): Promise<void> {
  if (initialLanguage !== 'zh-TW') return;
  await ensureTraditionalChineseResources();
  await i18n.changeLanguage('zh-TW');
}

export default i18n;
