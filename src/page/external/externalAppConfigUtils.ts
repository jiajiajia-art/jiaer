import type {
  ExternalDeveloperApp,
} from '../../api/externalSdkApi';

export const CAPABILITY_OPTIONS = [
  { key: 'identity', label: '账号绑定', hint: '让游戏用户绑定 Funloom 账号' },
  { key: 'wallet.balance', label: 'KK币余额', hint: '读取玩家 KK币余额' },
  { key: 'wallet.consume', label: 'KK币消费', hint: '扣除 KK币并记录平台流水' },
  { key: 'items.exchange', label: '道具兑换', hint: '按平台配置扣费并兑换道具' },
  { key: 'recharge', label: '充值', hint: '创建 Funloom 充值会话' },
  { key: 'ai.text', label: '文字 AI', hint: '调用已配置的文字模型场景' },
  { key: 'ai.image', label: '图片 AI', hint: '调用已配置的图片模型场景' },
  { key: 'webhook', label: 'Webhook', hint: '接收充值、消费和 AI 状态事件' },
];

export function defaultCapabilities(app: ExternalDeveloperApp) {
  if (Array.isArray(app.capabilities)) {
    return app.capabilities.includes('wallet.consume') && !app.capabilities.includes('items.exchange')
      ? [...app.capabilities, 'items.exchange']
      : [...app.capabilities];
  }
  return CAPABILITY_OPTIONS.map((option) => option.key);
}
