import { api } from './base';

export interface HostedGameSummary {
  appId: string;
  title: string;
  description: string;
  audienceType: 'male' | 'female' | 'all' | null;
  isPublished: boolean;
  reviewStatus: string;
  publishedVersion: number;
  activeVersion: string | null;
  draftVersion: string | null;
  createdAt: string | null;
  updatedAt: string | null;
  packageUploaded?: boolean;
}

export type HostedAudience = 'male' | 'female' | 'all';
export interface HostedModel { catalogId: number; modelId: string; displayName: string; capability: 'text' | 'image' }

export interface HostedScene {
  sceneCode: string;
  name: string;
  enabled: boolean;
  modality?: 'chat' | 'image';
  model?: string;
  modelCatalogId?: number;
  maxOutputTokens: number;
}

export interface HostedItem {
  itemId: string;
  name: string;
  enabled: boolean;
  price: number;
  quantity: number;
}

export interface HostedConfig {
  save: { enabled: boolean };
  ai: { enabled: boolean; scenes: HostedScene[] };
  items: { enabled: boolean; definitions: HostedItem[] };
  recharge: { enabled: boolean };
}

export interface HostedSettingsDraft {
  title: string;
  description?: string;
  audienceType: HostedAudience | null;
  tagIds: number[];
  config: HostedConfig;
}

export interface HostedGameSettings extends HostedSettingsDraft {
  appId: string;
  description: string;
  revision: string;
  activeConfig: HostedConfig | null;
  reviewStatus: string;
  reviewNotice?: string | null;
  activeVersion: string | null;
  draftVersion: string | null;
  packageUploaded: boolean;
  testCompletion: { version: string; completedAt: string } | null;
  integration: {
    appId: string;
    protocolVersion: 2;
    capabilities: Record<string, unknown>;
    scenes: HostedScene[];
    items: HostedItem[];
    playPath: string;
    testPath: string;
  };
}

export interface OrdinaryWorkflowState {
  appId: string;
  title: string;
  description: string;
  audienceType: HostedAudience | null;
  tagIds: number[];
  isPublished: boolean;
  reviewStatus: string;
  publishedVersion: number;
  activeVersion: string | null;
  draftVersion: string | null;
  packageUploaded: boolean;
  testCompletion: { version: string; completedAt: string } | null;
}

export interface HostedApiEnvelope<T> {
  success: boolean;
  data: T;
  message?: string;
  error?: { code: string; message: string; retryable: boolean };
}

// 现有全局 403 拦截器只接受字符串 error；托管接口使用结构化错误，交由页面解析。
const hostedResponseStatus = (status: number) => (status >= 200 && status < 300) || status === 403;

const hostedGameApi = {
  models: (capability: 'text' | 'image' = 'text', signal?: AbortSignal) => api.get<HostedApiEnvelope<HostedModel[]>>('/hosted/models', { params: { capability }, signal, validateStatus: hostedResponseStatus }),
  list: (signal?: AbortSignal, kind: 'advanced' | 'ordinary' = 'advanced', offset = 0) => api.get<HostedApiEnvelope<HostedGameSummary[]>>('/hosted/games', { params: { kind, offset }, signal, validateStatus: hostedResponseStatus }),
  create: (data: { requestId: string; title: string; audienceType?: HostedAudience; tagIds?: number[] }) =>
    api.post<HostedApiEnvelope<{ appId: string }>>('/hosted/games', data, { validateStatus: hostedResponseStatus }),
  settings: (appId: string, signal?: AbortSignal) =>
    api.get<HostedApiEnvelope<HostedGameSettings>>(`/hosted/games/${encodeURIComponent(appId)}/settings`, { signal, validateStatus: hostedResponseStatus }),
  completeTest: (appId: string, version: string) =>
    api.post<HostedApiEnvelope<NonNullable<HostedGameSettings['testCompletion']>>>(`/hosted/games/${encodeURIComponent(appId)}/test-completion`, { version }, { validateStatus: hostedResponseStatus }),
  ordinaryWorkflow: (appId: string, signal?: AbortSignal) =>
    api.get<HostedApiEnvelope<OrdinaryWorkflowState>>(`/hosted/games/${encodeURIComponent(appId)}/ordinary-workflow`, { signal, validateStatus: hostedResponseStatus }),
  completeOrdinaryTest: (appId: string, version: string) =>
    api.post<HostedApiEnvelope<NonNullable<OrdinaryWorkflowState['testCompletion']>>>(`/hosted/games/${encodeURIComponent(appId)}/ordinary-test-completion`, { version }, { validateStatus: hostedResponseStatus }),
  saveSettings: (appId: string, data: HostedSettingsDraft & { revision: string }) =>
    api.put<HostedApiEnvelope<HostedGameSettings>>(`/hosted/games/${encodeURIComponent(appId)}/settings`, data, { validateStatus: hostedResponseStatus }),
};

export default hostedGameApi;
