import type { ApiResponse } from '../api.types';
import { api } from '../base';
import type { TtsGatewayPreset, TtsModel } from '../../lib/ttsConfig';

export interface AdminTtsConfigData {
  models: string[];
  gatewayPresets?: TtsGatewayPreset[];
  openaiBaseUrl?: string;
  openaiBaseUrlFallback?: string;
  activeModelCatalogId?: number | null;
  activeModel?: TtsModel | string;
  apiKeySet?: boolean;
  apiKeyHint?: string;
}

export interface AdminTtsModelsData {
  openaiBaseUrl: string;
  models: string[];
  count: number;
}

export interface AdminTtsApiKeyData {
  openaiApiKey: string;
}

export interface SaveTtsConfigPayload {
  openaiBaseUrl?: string;
  openaiApiKey?: string;
  clearApiKey?: boolean;
}

const adminTtsConfigApi = {
  /** 功能注释：读取语音网关与当前启用模型 */
  getConfig: () =>
    api.get<ApiResponse<AdminTtsConfigData>>('/admin/tts-config'),

  getApiKey: () =>
    api.get<ApiResponse<AdminTtsApiKeyData>>('/admin/tts-config/api-key'),

  saveConfig: (payload: SaveTtsConfigPayload) =>
    api.put<ApiResponse<AdminTtsConfigData>>('/admin/tts-config', payload),

  listModels: (payload: { openaiBaseUrl?: string; openaiApiKey?: string }) =>
    api.post<ApiResponse<AdminTtsModelsData>>('/admin/tts-config/models', payload),
};

export default adminTtsConfigApi;
