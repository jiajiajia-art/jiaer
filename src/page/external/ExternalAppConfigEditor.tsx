import { useState } from 'react';
import { MdClose, MdSave } from 'react-icons/md';
import toast from 'react-hot-toast';
import type {
  ExternalDeveloperAiModel,
  ExternalDeveloperAiScene,
  ExternalDeveloperApp,
  ExternalDeveloperItemDefinition,
} from '../../api/externalSdkApi';
import { externalSdkApi } from '../../api/externalSdkApi';
import { HOST_ADDRESS } from '../../config';
import { getAppBasePath } from '../../lib/appBasePath';
import { getApiErrorMessage } from '../../utils/error';
import styles from './DeveloperExternalGames.module.css';

const CAPABILITY_OPTIONS = [
  { key: 'identity', label: '账号绑定', hint: '让游戏用户绑定 Funloom 账号' },
  { key: 'wallet.balance', label: 'KK币余额', hint: '读取玩家 KK币余额' },
  { key: 'wallet.consume', label: 'KK币消费', hint: '扣除 KK币并记录平台流水' },
  { key: 'recharge', label: '充值', hint: '创建 Funloom 充值会话' },
  { key: 'ai.text', label: '文字 AI', hint: '调用已配置的文字模型场景' },
  { key: 'ai.image', label: '图片 AI', hint: '调用已配置的图片模型场景' },
  { key: 'webhook', label: 'Webhook', hint: '接收充值、消费和 AI 状态事件' },
];

type EditableAiScene = ExternalDeveloperAiScene & { editorId: string };
let nextSceneEditorId = 0;

function createSceneEditorId(appId: string) {
  nextSceneEditorId += 1;
  return `${appId}:scene:${nextSceneEditorId}`;
}

interface ExternalAppConfigEditorProps {
  app: ExternalDeveloperApp;
  textModels: ExternalDeveloperAiModel[];
  imageModels: ExternalDeveloperAiModel[];
  modelsLoading: boolean;
  onSave: (config: {
    capabilities: string[];
    aiScenes: ExternalDeveloperAiScene[];
    items: ExternalDeveloperItemDefinition[];
  }) => Promise<void>;
  onSecretAvailable: () => void;
  onCancel: () => void;
}

function defaultCapabilities(app: ExternalDeveloperApp) {
  if (Array.isArray(app.capabilities)) return [...app.capabilities];
  return CAPABILITY_OPTIONS.map((option) => option.key);
}

function serializeConfig(config: {
  capabilities: string[];
  aiScenes: Array<ExternalDeveloperAiScene & { editorId?: string }>;
  items: ExternalDeveloperItemDefinition[];
}) {
  return JSON.stringify({
    ...config,
    aiScenes: config.aiScenes.map(({ editorId: _editorId, ...scene }) => scene),
  });
}

function resolveAbsoluteBaseUrl(configuredBase: string, origin: string): string {
  const base = String(configuredBase || '').trim();
  if (!origin) return base.replace(/\/+$/, '');
  return new URL(base || '/', origin).href.replace(/\/+$/, '');
}

export function resolveIntegrationEnvironment(origin = typeof window !== 'undefined' ? window.location.origin : '') {
  return {
    apiBaseUrl: resolveAbsoluteBaseUrl(HOST_ADDRESS, origin),
    frontendBaseUrl: resolveAbsoluteBaseUrl(getAppBasePath(), origin),
  };
}

export function buildIntegrationInfoText(
  app: ExternalDeveloperApp,
  appSecret: string,
  config?: {
    capabilities: string[];
    aiScenes: ExternalDeveloperAiScene[];
    items: ExternalDeveloperItemDefinition[];
  },
) {
  const capabilities = config?.capabilities ?? defaultCapabilities(app);
  const aiScenes = config?.aiScenes ?? app.aiScenes ?? [];
  const items = config?.items ?? app.items ?? [];
  const environment = resolveIntegrationEnvironment();
  const capabilityText = capabilities.map((key) => `- ${CAPABILITY_OPTIONS.find((option) => option.key === key)?.label || key} (${key})`).join('\n') || '- 无';
  const sceneText = aiScenes.filter((scene) => scene.enabled).map((scene) => [
    `- sceneCode: ${scene.sceneCode}`,
    `  名称: ${scene.name}`,
    `  类型: ${scene.modality === 'image' ? '生图' : '生文'}`,
    `  平台模型: ${scene.displayName}`,
  ].join('\n')).join('\n') || '- 无';
  const itemText = items.filter((item) => item.enabled).map((item) => `- itemId: ${item.itemId}（${item.name}）`).join('\n') || '- 无';

  return [
    `外部游戏: ${app.name}`,
    '当前 Funloom 环境:',
    `FUNLOOM_API_BASE_URL=${environment.apiBaseUrl}`,
    `FUNLOOM_FRONTEND_BASE_URL=${environment.frontendBaseUrl}`,
    ...(app.webhookUrl ? [`FUNLOOM_WEBHOOK_URL=${app.webhookUrl}`] : []),
    '',
    `FUNLOOM_APP_ID=${app.appId}`,
    `FUNLOOM_APP_SECRET=${appSecret}`,
    '',
    '请将 FUNLOOM_APP_SECRET 仅保存在游戏后端环境变量或 Secret 管理器中，不要放进浏览器前端或提交到 Git。',
    '',
    '已开启的平台能力:', capabilityText,
    '',
    'AI 场景（调用时传 sceneCode）:', sceneText,
    '',
    '已启用道具:', itemText,
  ].join('\n');
}

export default function ExternalAppConfigEditor({
  app,
  textModels,
  imageModels,
  modelsLoading,
  onSave,
  onSecretAvailable,
  onCancel,
}: ExternalAppConfigEditorProps) {
  const initialCapabilities = defaultCapabilities(app);
  const initialAiScenes = app.aiScenes ?? [];
  const initialItems = app.items ?? [];
  const [capabilities, setCapabilities] = useState<string[]>(initialCapabilities);
  const [aiScenes, setAiScenes] = useState<EditableAiScene[]>(() => initialAiScenes.map((scene) => ({
    ...scene,
    editorId: createSceneEditorId(app.appId),
  })));
  const [items, setItems] = useState<ExternalDeveloperItemDefinition[]>(() => [...initialItems]);
  const [savedConfig, setSavedConfig] = useState<string | null>(() => (
    app.capabilities === null || app.capabilities === undefined
      ? null
      : serializeConfig({
        capabilities: initialCapabilities,
        aiScenes: initialAiScenes,
        items: initialItems,
      })
  ));
  const [saving, setSaving] = useState(false);
  const [secretAvailable, setSecretAvailable] = useState(!!app.secretAvailable);
  const [legacySecret, setLegacySecret] = useState('');
  const [bindingSecret, setBindingSecret] = useState(false);
  const currentConfig = { capabilities, aiScenes, items };
  const isDirty = savedConfig === null || serializeConfig(currentConfig) !== savedConfig;
  const persistedConfig = {
    capabilities,
    aiScenes: aiScenes.map(({ editorId: _editorId, ...scene }) => scene),
    items,
  };

  const toggleCapability = (key: string) => {
    setCapabilities((prev) => (prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]));
  };

  const addAiScene = () => {
    const modality = capabilities.includes('ai.image') && !capabilities.includes('ai.text') ? 'image' : 'chat';
    const requiredCapability = modality === 'image' ? 'ai.image' : 'ai.text';
    const models = modality === 'image' ? imageModels : textModels;
    const firstModel = models[0];
    if (!firstModel) {
      toast.error('当前没有可用的该类型 AI 模型');
      return;
    }
    setCapabilities((prev) => (prev.includes(requiredCapability) ? prev : [...prev, requiredCapability]));
    const index = aiScenes.length + 1;
    setAiScenes((prev) => [...prev, {
      sceneCode: `scene_${index}`,
      name: `AI 场景 ${index}`,
      modality,
      modelCatalogId: firstModel.catalogId,
      displayName: firstModel.displayName,
      enabled: true,
      editorId: createSceneEditorId(app.appId),
    }]);
  };

  const addItem = () => {
    const index = items.length + 1;
    setItems((prev) => [...prev, {
      itemId: `item_${index}`,
      name: `游戏道具 ${index}`,
      exchangePrice: 0,
      enabled: true,
    }]);
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(persistedConfig);
      setSavedConfig(serializeConfig(currentConfig));
    } catch (error) {
      toast.error(getApiErrorMessage(error, '平台能力保存失败，请稍后重试。'));
    } finally {
      setSaving(false);
    }
  };

  const handleBindSecret = async () => {
    setBindingSecret(true);
    try {
      await externalSdkApi.bindDeveloperAppSecret(app.appId, legacySecret.trim());
      setSecretAvailable(true);
      onSecretAvailable();
      setLegacySecret('');
      toast.success('原密钥已验证并安全保存，可重复复制');
    } catch (error) {
      toast.error(getApiErrorMessage(error, '密钥验证失败，请检查原密钥。'));
    } finally {
      setBindingSecret(false);
    }
  };

  return (
    <div className={styles.configEditor}>
      <div className={styles.configEditorHeader}>
        <div>
          <strong>编辑「{app.name}」的平台配置</strong>
          <p>以下配置只属于当前外部游戏，不会影响其他 App。</p>
        </div>
        <button type="button" className={styles.miniButton} onClick={onCancel} disabled={saving}>
          <MdClose />
          取消
        </button>
      </div>

      <div className={styles.configBlock}>
        <div className={styles.configHeader}>
          <div>
            <strong>开启平台能力</strong>
            <p>只开启当前游戏实际会调用的能力，平台会按这里的选择拦截接口。</p>
          </div>
        </div>
        <div className={styles.capabilityGrid}>
          {CAPABILITY_OPTIONS.map((option) => (
            <label key={option.key} className={styles.capabilityOption}>
              <input
                type="checkbox"
                checked={capabilities.includes(option.key)}
                onChange={() => toggleCapability(option.key)}
              />
              <span>
                <strong>{option.label}</strong>
                <small>{option.hint}</small>
              </span>
            </label>
          ))}
        </div>
      </div>

      <div className={styles.configBlock}>
        <div className={styles.configHeader}>
          <div>
            <strong>AI 场景与模型</strong>
            <p>当前游戏只需要使用场景码；模型展示名称由平台提供。</p>
          </div>
          <button type="button" className={styles.miniButton} onClick={addAiScene} disabled={modelsLoading}>
            添加场景
          </button>
        </div>
        {aiScenes.length === 0 ? <p className={styles.notice}>暂未配置 AI 场景。开启 AI 能力后，可以添加对应场景。</p> : null}
        {aiScenes.map((scene, index) => {
          const models = scene.modality === 'image' ? imageModels : textModels;
          return (
            <div key={scene.editorId} className={styles.configRow}>
              <div className={styles.configRowHeader}>
                <strong>场景 {index + 1}</strong>
                <button
                  type="button"
                  className={styles.removeButton}
                  onClick={() => setAiScenes((prev) => prev.filter((_, itemIndex) => itemIndex !== index))}
                >
                  移除
                </button>
              </div>
              <div className={styles.configFieldGrid}>
                <label className={styles.field}>
                  <span>场景码</span>
                  <input value={scene.sceneCode} onChange={(event) => setAiScenes((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, sceneCode: event.target.value } : item))} />
                </label>
                <label className={styles.field}>
                  <span>场景名称</span>
                  <input value={scene.name} onChange={(event) => setAiScenes((prev) => prev.map((item, itemIndex) => itemIndex === index ? { ...item, name: event.target.value } : item))} />
                </label>
                <label className={styles.field}>
                  <span>类型</span>
                  <select
                    value={scene.modality}
                    onChange={(event) => {
                      const modality = event.target.value as 'chat' | 'image';
                      const nextModel = (modality === 'image' ? imageModels : textModels)[0];
                      const requiredCapability = modality === 'image' ? 'ai.image' : 'ai.text';
                      setCapabilities((prev) => (prev.includes(requiredCapability) ? prev : [...prev, requiredCapability]));
                      setAiScenes((prev) => prev.map((item, itemIndex) => itemIndex === index ? {
                        ...item,
                        modality,
                        modelCatalogId: nextModel?.catalogId ?? item.modelCatalogId,
                        displayName: nextModel?.displayName ?? item.displayName,
                      } : item));
                    }}
                  >
                    <option value="chat">文字</option>
                    <option value="image">图片</option>
                  </select>
                </label>
                <label className={styles.field}>
                  <span>平台模型</span>
                  <select
                    value={scene.modelCatalogId}
                    onChange={(event) => {
                      const nextModel = models.find((model) => model.catalogId === Number(event.target.value));
                      if (!nextModel) return;
                      setAiScenes((prev) => prev.map((item, itemIndex) => itemIndex === index ? {
                        ...item,
                        modelCatalogId: nextModel.catalogId,
                        displayName: nextModel.displayName,
                      } : item));
                    }}
                  >
                    {models.map((model) => <option key={model.catalogId} value={model.catalogId}>{model.displayName}</option>)}
                  </select>
                </label>
              </div>
            </div>
          );
        })}
      </div>

      <div className={styles.configBlock}>
        <div className={styles.configHeader}>
          <div>
            <strong>游戏道具规则</strong>
            <p>平台只保存当前游戏的兑换规则；道具数量、发放和消耗仍由外部游戏自己的后端负责。</p>
          </div>
          <button type="button" className={styles.miniButton} onClick={addItem}>添加道具</button>
        </div>
        {items.map((item, index) => (
          <div key={index} className={styles.configRow}>
            <div className={styles.configRowHeader}>
              <strong>道具 {index + 1}</strong>
              <button type="button" className={styles.removeButton} onClick={() => setItems((prev) => prev.filter((_, itemIndex) => itemIndex !== index))}>移除</button>
            </div>
            <div className={styles.configFieldGrid}>
              <label className={styles.field}>
                <span>道具 ID</span>
                <input value={item.itemId} onChange={(event) => setItems((prev) => prev.map((entry, itemIndex) => itemIndex === index ? { ...entry, itemId: event.target.value } : entry))} />
              </label>
              <label className={styles.field}>
                <span>道具名称</span>
                <input value={item.name} onChange={(event) => setItems((prev) => prev.map((entry, itemIndex) => itemIndex === index ? { ...entry, name: event.target.value } : entry))} />
              </label>
              <label className={styles.field}>
                <span>兑换价 KK币</span>
                <input type="number" min="0" value={item.exchangePrice} onChange={(event) => setItems((prev) => prev.map((entry, itemIndex) => itemIndex === index ? { ...entry, exchangePrice: Math.max(0, Number(event.target.value) || 0) } : entry))} />
              </label>
            </div>
          </div>
        ))}
      </div>

      <div className={styles.configBlock}>
        <div className={styles.configHeader}>
          <div>
            <strong>接入信息</strong>
            <p>可在游戏名称旁复制 AppID、密钥、当前已保存的平台能力、AI 场景和道具信息。</p>
          </div>
        </div>
        {!secretAvailable ? (
          <div className={styles.configFieldGrid}>
            <label className={styles.field}>
              <span>绑定当前 App Secret</span>
              <input type="password" autoComplete="off" value={legacySecret} onChange={(event) => setLegacySecret(event.target.value)} placeholder="输入创建时保存的原密钥" />
            </label>
            <div className={styles.field}>
              <span>&nbsp;</span>
              <button type="button" className={styles.copyButton} onClick={() => void handleBindSecret()} disabled={bindingSecret || !legacySecret.trim()}>
                {bindingSecret ? '验证并保存中...' : '验证并绑定原密钥'}
              </button>
            </div>
          </div>
        ) : null}
        <p className={styles.notice}>密钥不会因复制而轮换；平台在服务端加密保存，复制响应不会缓存。</p>
      </div>

      <div className={styles.configEditorActions}>
        <button type="button" className={styles.copyButton} onClick={onCancel} disabled={saving}>
          取消
        </button>
        <button type="button" className={styles.primaryButton} onClick={() => void handleSave()} disabled={saving || !isDirty}>
          <MdSave />
          {saving ? '保存中...' : isDirty ? '保存当前游戏配置' : '已保存'}
        </button>
      </div>
    </div>
  );
}
