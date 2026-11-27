/**
 * 后台语音（TTS）配置：独立 OpenAI 兼容网关（与文案 / 生图互不影响）。
 */

export const TTS_MODELS = ['tts-1', 'tts-1-hd'] as const;
export type TtsModel = (typeof TTS_MODELS)[number];

export const DEFAULT_TTS_MODEL: TtsModel = 'tts-1';
export const DEFAULT_TTS_OPENAI_BASE_URL = 'https://epone.ggb.today';

export interface TtsGatewayPreset {
  id: string;
  label: string;
  baseUrl: string;
}

export const DEFAULT_TTS_GATEWAY_PRESETS: readonly TtsGatewayPreset[] = [
  { id: 'epone', label: 'epone / ggb', baseUrl: 'https://epone.ggb.today' },
  { id: 'tokenhub', label: 'TokenHub', baseUrl: 'https://tokenhub.tencentmaas.com' },
  { id: 'openai', label: 'OpenAI', baseUrl: 'https://api.openai.com' },
  { id: 'openrouter', label: 'OpenRouter', baseUrl: 'https://openrouter.ai/api' },
];

/** 功能注释：剥误填路径，只保留基础 URL（去掉 /audio/speech、/v1 等）。 */
export function normalizeTtsOpenAiBaseUrl(value: unknown): string {
  let raw = String(value || '').trim();
  if (!raw) return '';
  raw = raw.replace(/\/+$/, '');
  raw = raw.replace(/\/v1\/audio\/speech$/i, '');
  raw = raw.replace(/\/audio\/speech$/i, '');
  raw = raw.replace(/\/v1\/chat\/completions$/i, '');
  raw = raw.replace(/\/chat\/completions$/i, '');
  raw = raw.replace(/\/v1$/i, '');
  if (!/^https?:\/\//i.test(raw)) return '';
  try {
    const u = new URL(raw);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return '';
    return `${u.origin}${u.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}
