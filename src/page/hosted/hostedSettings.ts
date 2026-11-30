import type { HostedApiEnvelope, HostedGameSettings, HostedSettingsDraft } from '../../api/hostedGameApi';
import { HOST_ADDRESS } from '../../config';
import { hostedIdentifierIssue } from './hostedIdentifier';

export function unwrapHosted<T>(body: HostedApiEnvelope<T>): T {
  if (!body.success || body.data == null) {
    throw Object.assign(new Error(body.error?.message || body.message || '请求失败，请重试'), {
      code: body.error?.code, retryable: body.error?.retryable,
    });
  }
  return body.data;
}

export function hostedError(error: unknown): string {
  const value = error as { response?: { status?: number; data?: { error?: { message?: string }; message?: string } }; message?: string };
  return value?.response?.data?.error?.message || value?.response?.data?.message || value?.message || '请求失败，请重试';
}

export function isHostedConflict(error: unknown): boolean {
  const value = error as { response?: { status?: number; data?: { error?: { code?: string } } }; code?: string };
  return value?.response?.status === 409 || /conflict|revision/i.test(value?.code || value?.response?.data?.error?.code || '');
}

export function settingsDraft(settings: HostedGameSettings): HostedSettingsDraft {
  return structuredClone({ title: settings.title, description: settings.description || '', audienceType: settings.audienceType, tagIds: settings.tagIds, config: { ...settings.config, save: { enabled: true }, recharge: { enabled: true } } });
}

export function validateHostedDraft(draft: HostedSettingsDraft): string[] {
  const errors: string[] = [];
  if (!draft.title.trim() || draft.title.trim().length > 80) errors.push('游戏名称需为 1 至 80 个字符');
  if (draft.tagIds.length > 1) errors.push('作品标签只能选择 1 个');
  const { ai, items } = draft.config;
  if (ai.enabled && !ai.scenes.some(row => row.enabled)) errors.push('启用 AI 时，至少添加并启用一个场景');
  if (items.enabled && !items.definitions.some(row => row.enabled)) errors.push('启用道具时，至少添加并启用一个道具');
  if (ai.enabled) {
    ai.scenes.forEach((row, index) => {
      if (hostedIdentifierIssue(row.sceneCode, ai.scenes.map(scene => scene.sceneCode))) errors.push(`场景 ${index + 1} 的 sceneCode 需为 1–64 位，以英文字母或数字开头，仅允许英文字母、数字、点、下划线和连字符，且不能重复`);
      const hasModel = row.modality === 'image'
        ? Number.isSafeInteger(row.modelCatalogId) && (row.modelCatalogId ?? 0) > 0
        : typeof row.model === 'string' && !!row.model.trim();
      if (!row.name.trim() || !hasModel) errors.push(`场景 ${index + 1} 需填写名称和已启用的对应类型模型`);
      if (!Number.isSafeInteger(row.maxOutputTokens) || row.maxOutputTokens <= 0) errors.push(`场景 ${index + 1} 的输出 token 上限必须为正整数`);
    });
  }
  items.definitions.forEach((row, index) => {
    if (hostedIdentifierIssue(row.itemId, items.definitions.map(item => item.itemId))) errors.push(`道具 ${index + 1} 的 itemId 需为 1–64 位，以英文字母或数字开头，仅允许英文字母、数字、点、下划线和连字符，且不能重复`);
    if (!row.name.trim()) errors.push(`道具 ${index + 1} 需填写名称`);
    if (!Number.isSafeInteger(row.price) || row.price < 0) errors.push(`道具 ${index + 1} 的价格必须为非负安全整数；0 表示仅发放／消费，不开放兑换`);
    if (!Number.isSafeInteger(row.quantity) || row.quantity <= 0) errors.push(`道具 ${index + 1} 的数量必须为正整数`);
  });
  return errors;
}

export function publishRequirements(settings: HostedGameSettings): string[] {
  return [!settings.audienceType && '作品分类', settings.tagIds.length !== 1 && '1 个作品标签', !settings.packageUploaded && '游戏包'].filter(Boolean) as string[];
}

export const hostedSettingsPath = (appId: string) => `/developer/hosted-games/${encodeURIComponent(appId)}`;
export const hostedUploadPath = (appId: string) => `/customif/create?appId=${encodeURIComponent(appId)}&mode=hosted`;
export const hostedPublishPath = (appId: string) => `/createGame?mode=stats&gameId=${encodeURIComponent(appId)}`;
export const hostedPlayPath = (appId: string) => `/customif/${encodeURIComponent(appId)}`;
export const hostedTestPath = (appId: string) => `${hostedPlayPath(appId)}?testMode=creator`;

export function hostedIntegrationUrl(appId: string, apiBase = HOST_ADDRESS, origin = window.location.origin): string {
  return new URL(`${apiBase.replace(/\/+$/, '')}/api/hosted/games/${encodeURIComponent(appId)}/integration`, origin).href;
}

export function publicIntegration(settings: HostedGameSettings): string {
  // 仅按白名单导出公开字段，提示词由游戏运行时提供。
  const { integration, config } = settings;
  return JSON.stringify({
    appId: settings.appId,
    protocolVersion: 2,
    integrationUrl: hostedIntegrationUrl(settings.appId),
    connectExample: `connectHostedGame({ appId: ${JSON.stringify(settings.appId)} })`,
    configuration: 'saved-draft',
    capabilities: { user: true, save: true, ai: config.ai.enabled, items: config.items.enabled, recharge: true },
    scenes: integration.scenes.map(({ sceneCode, name, enabled, modality, model, modelCatalogId, maxOutputTokens }) => ({ sceneCode, name, enabled, modality, model, modelCatalogId, maxOutputTokens })),
    items: integration.items.map(({ itemId, name, enabled, price, quantity }) => ({ itemId, name, enabled, price, quantity })),
    playPath: hostedPlayPath(settings.appId),
  }, null, 2);
}

export function reviewText(status: string): string {
  return ({ none: '无待审申请', pending_review: '首次发布审核中', update_pending_review: '更新审核中', rejected: '首次发布被拒绝', update_rejected: '更新被拒绝', approved: '审核通过' } as Record<string, string>)[status] || status || '无待审申请';
}
