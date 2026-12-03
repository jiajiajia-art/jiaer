/**
 * 功能注释：本地联调后端预设（Figma Make 导入时根据 scripts/viteDevProxyCnTest.check.mjs 重建）。
 * 根目录 devApiPresets.ts 被 .gitignore 忽略；.figma/make/install 在其缺失时从本模板复制。
 * 切换后端：只改根目录 devApiPresets.ts 顶部的 ACTIVE_DEV_API。
 */
export const ACTIVE_DEV_API: DevApiPresetKey = 'cn-gogo';

export type DevApiPresetKey =
  | 'cn-test'
  | 'cn-prod'
  | 'cn-gogo'
  | 'cn-neo'
  | 'cn-qqq'
  | 'cn-abc'
  | 'cf-test2'
  | 'local';

export interface DevApiPreset {
  key: DevApiPresetKey;
  label: string;
  apiOrigin: string;
  apiPathPrefix?: string;
}

const PRESETS: Record<DevApiPresetKey, Omit<DevApiPreset, 'key'>> = {
  'cn-test': { label: '阿里云测试', apiOrigin: 'https://kurangames.cn', apiPathPrefix: '/cn-test-api' },
  'cn-prod': { label: '阿里云正式', apiOrigin: 'https://kurangames.cn' },
  'cn-gogo': { label: '同事机 gogo', apiOrigin: 'https://gogo.kurangames.cn' },
  'cn-neo': { label: '同事机 neo', apiOrigin: 'https://neo.kurangames.cn' },
  'cn-qqq': { label: '同事机 qqq', apiOrigin: 'https://qqq.kurangames.cn' },
  'cn-abc': { label: '同事机 abc', apiOrigin: 'https://abc.kurangames.cn' },
  'cf-test2': { label: 'Cloudflare 测试', apiOrigin: 'https://api-test2.kurangames.com' },
  local: { label: '本机 wrangler', apiOrigin: 'http://127.0.0.1:8787' },
};

export const DEV_API_PRESET_KEYS = Object.keys(PRESETS) as DevApiPresetKey[];

export function resolveDevApiPresetKey(): DevApiPresetKey {
  return DEV_API_PRESET_KEYS.includes(ACTIVE_DEV_API) ? ACTIVE_DEV_API : 'cn-test';
}

export function getDevApiPreset(key: string = resolveDevApiPresetKey()): DevApiPreset {
  const k = (DEV_API_PRESET_KEYS as string[]).includes(key) ? (key as DevApiPresetKey) : 'cn-test';
  return { key: k, ...PRESETS[k] };
}

interface ProxyEntry {
  target: string;
  changeOrigin: boolean;
  secure: boolean;
  ws?: boolean;
  rewrite?: (path: string) => string;
}

export function buildViteDevProxy(preset: DevApiPreset): Record<string, ProxyEntry> {
  const target = preset.apiOrigin;
  const prefix = preset.apiPathPrefix || '';
  const prefixed = (ws = false): ProxyEntry => ({
    target,
    changeOrigin: true,
    secure: false,
    ...(ws ? { ws: true } : {}),
    ...(prefix ? { rewrite: (path: string) => `${prefix}${path}` } : {}),
  });
  const plain = (): ProxyEntry => ({ target, changeOrigin: true, secure: false });
  return {
    '/api': prefixed(true),
    '/openapi': prefixed(),
    '/uploads': plain(),
    '/interactive-fiction-game-avatar': plain(),
    '/public': plain(),
  };
}
