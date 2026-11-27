export function resolveIntegrationEnvironment(
  configuredApiBase: string,
  configuredFrontendBase: string,
  origin = typeof window !== 'undefined' ? window.location.origin : '',
) {
  const resolve = (value: string) => {
    const base = String(value || '').trim();
    if (!origin) return base.replace(/\/+$/, '');
    return new URL(base || '/', origin).href.replace(/\/+$/, '');
  };
  return { apiBaseUrl: resolve(configuredApiBase), frontendBaseUrl: resolve(configuredFrontendBase) };
}

export function buildHostedCopyText(input: {
  appId: string; title?: string; description?: string; audienceType?: string | null;
  tagIds?: number[]; shareRatio?: number | null; config?: unknown;
}) {
  return [
    `应用 ID：${input.appId}`, `标题：${input.title || '-'}`, `描述：${input.description || '-'}`,
    `受众类型：${input.audienceType || '-'}`, `标签：${input.tagIds?.join('、') || '-'}`,
    `分成比例：${input.shareRatio == null ? '-' : input.shareRatio}`,
    `配置：${JSON.stringify(input.config || null)}`,
  ].join('\n');
}

export function buildExternalCopyText(input: {
  appId: string; name?: string; appSecret: string; apiBaseUrl?: string; frontendBaseUrl?: string;
  webhookUrl?: string | null; capabilities?: string[] | null;
  aiScenes?: Array<{ sceneCode: string; name: string; modality: 'chat' | 'image'; displayName: string; enabled: boolean }> | null;
  items?: Array<{ itemId: string; name: string; exchangePrice: number; quantity: number; enabled: boolean }> | null;
}) {
  const labels: Record<string, string> = {
    identity: '账号绑定', 'wallet.balance': 'KK币余额', 'wallet.consume': 'KK币消费',
    recharge: '充值', 'ai.text': '文字 AI', 'ai.image': '图片 AI', webhook: 'Webhook',
  };
  const capabilities = (input.capabilities || []).map((key) => `- ${labels[key] || key} (${key})`).join('\n') || '- 无';
  const scenes = (input.aiScenes || []).filter((item) => item.enabled).map((item) => [
    `- sceneCode: ${item.sceneCode}`, `  名称: ${item.name}`,
    `  类型: ${item.modality === 'image' ? '生图' : '生文'}`, `  平台模型: ${item.displayName}`,
  ].join('\n')).join('\n') || '- 无';
  const items = (input.items || []).filter((item) => item.enabled).map((item) => [
    `- itemId: ${item.itemId}`, `  名称: ${item.name}`,
    `  兑换价: ${item.exchangePrice}`, `  每次兑换数量: ${item.quantity}`,
  ].join('\n')).join('\n') || '- 无';
  return [
    `外部游戏: ${input.name || '-'}`, '当前 Funloom 环境:',
    `FUNLOOM_API_BASE_URL=${input.apiBaseUrl || '-'}`, `FUNLOOM_FRONTEND_BASE_URL=${input.frontendBaseUrl || '-'}`,
    ...(input.webhookUrl ? [`FUNLOOM_WEBHOOK_URL=${input.webhookUrl}`] : []), '',
    `FUNLOOM_APP_ID=${input.appId}`, `FUNLOOM_APP_SECRET=${input.appSecret}`, '',
    '请将 FUNLOOM_APP_SECRET 仅保存在游戏后端环境变量或 Secret 管理器中，不要放进浏览器前端或提交到 Git。',
    '', '已开启的平台能力:', capabilities, '', 'AI 场景（调用时传 sceneCode）:', scenes, '',
    '已启用道具:', items,
  ].join('\n');
}
