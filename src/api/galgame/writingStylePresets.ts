import { HOST_ADDRESS } from '../../config';
import type { WritingStylePreset } from '../../lib/galgame/writingStylePresets';

export type ManagedWritingStylePreset = WritingStylePreset & { prompt: string; enabled: boolean };

async function request<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${HOST_ADDRESS}/api/writing-style-presets${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init?.headers },
  });
  const text = await response.text();
  let result: any;
  try {
    result = JSON.parse(text);
  } catch {
    throw new Error(text.slice(0, 200) || `请求失败（${response.status}）`);
  }
  if (!response.ok || !result.success) throw new Error(result.message || '文风预设请求失败');
  return result.data;
}

export const writingStylePresetsApi = {
  list: (token: string) => request<WritingStylePreset[]>(token, ''),
  manage: (token: string) => request<ManagedWritingStylePreset[]>(token, '/manage'),
  save: (token: string, preset: ManagedWritingStylePreset) =>
    request<ManagedWritingStylePreset>(token, `/manage/${encodeURIComponent(preset.id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(preset),
    }),
};
