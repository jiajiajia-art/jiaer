import { Button, Input, InputNumber, Select, Switch, Tooltip } from 'antd';
import { HelpCircle, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { HostedConfig, HostedItem, HostedScene } from '../../api/hostedGameApi';
import styles from '../HostedGames.module.css';
import { hostedIdentifierIssue } from './hostedIdentifier';
import HostedModelSelect from './HostedModelSelect';

function IdentifierField({ label, value, all, example, help, disabled, onChange }: {
  label: string; value: string; all: string[]; example: string; help: string;
  disabled: boolean; onChange: (value: string) => void;
}) {
  const { t } = useTranslation();
  const issue = hostedIdentifierIssue(value, all);
  return <label className={styles.field}>
    <span>{label} <span className={styles.requiredMark} aria-hidden="true">*</span><FieldHelp label={label} help={help} /></span>
    <Input value={value} placeholder={example} disabled={disabled} aria-invalid={!!value && !!issue}
      status={value && issue ? 'error' : undefined} onChange={event => onChange(event.target.value)} />
    <small className={styles.identifierHint}>{t('hostedCapabilities.identifierRule')}</small>
    {value && issue && <small className={styles.identifierError} role="alert">{t(`hostedCapabilities.identifier_${issue}`)}</small>}
  </label>;
}

function FieldHelp({ label, help }: { label: string; help: string }) {
  return <Tooltip title={help}>
    <span role="img" tabIndex={0} className={styles.fieldHelp} aria-label={`${label}: ${help}`}>
      <HelpCircle size={15} aria-hidden="true" />
    </span>
  </Tooltip>;
}

export default function HostedCapabilitiesForm({ value, onChange, disabled, savedConfig, savingSceneIndex, savingItemIndex, itemOrigins, onSaveScene, onSaveItem, onAddItem, onDeleteItem }: {
  value: HostedConfig; onChange: (value: HostedConfig) => void; disabled: boolean;
  savedConfig: HostedConfig; savingSceneIndex: number | null; savingItemIndex: number | null; itemOrigins: Array<number | null>; onSaveScene: (index: number) => void; onSaveItem: (index: number) => void; onAddItem: () => void; onDeleteItem: (index: number) => void;
}) {
  const { t } = useTranslation();
  const updateScene = (index: number, patch: Partial<HostedScene>) => onChange({ ...value, ai: { ...value.ai, scenes: value.ai.scenes.map((row, i) => i === index ? { ...row, ...patch } : row) } });
  const updateItem = (index: number, patch: Partial<HostedItem>) => onChange({ ...value, items: { ...value.items, definitions: value.items.definitions.map((row, i) => i === index ? { ...row, ...patch } : row) } });
  return <div className={styles.sections}>
    <section className={styles.card}><div className={styles.sectionHead}><div><h2>玩家信息</h2><p>由 Funloom 宿主提供当前玩家身份，游戏内无需再次登录。</p></div><span>始终启用</span></div></section>
    <section className={styles.card}><div className={styles.sectionHead}><div><h2>云存档</h2><p>游戏可通过 SDK 保存和读取玩家进度，无需单独开启。</p></div><span>始终启用</span></div></section>
    <section className={styles.card}>
      <div className={styles.sectionHead}><div><h2>AI 场景 <FieldHelp label="AI 场景" help={t('hostedCapabilities.aiSceneHelp')} /></h2><p>{t('hostedCapabilities.aiSceneDescription')}</p></div><Switch aria-label="启用 AI" checked={value.ai.enabled} disabled={disabled} onChange={enabled => onChange({ ...value, ai: { ...value.ai, enabled } })} /></div>
      {value.ai.scenes.map((scene, index) => {
        const saved = savedConfig.ai.scenes[index];
        const isSceneSaved = !!saved && JSON.stringify(scene) === JSON.stringify(saved);
        const isSavingScene = savingSceneIndex === index;
        return <fieldset className={styles.rowCard} key={index} disabled={disabled || isSavingScene}>
        <legend>场景 {index + 1}</legend>
        <div className={styles.sceneToolbar}><Switch aria-label={`启用场景 ${index + 1}`} checked={scene.enabled} disabled={disabled || isSavingScene} onChange={enabled => updateScene(index, { enabled })} /><div><Button type={isSceneSaved ? 'text' : 'primary'} className={isSceneSaved ? styles.sceneSavedButton : styles.sceneSaveButton} loading={isSavingScene} disabled={disabled || isSceneSaved} onClick={() => onSaveScene(index)}>{isSceneSaved ? '✔ 已保存' : '保存'}</Button><Button danger disabled={disabled || isSavingScene} icon={<Trash2 size={14} />} onClick={() => onChange({ ...value, ai: { ...value.ai, scenes: value.ai.scenes.filter((_, i) => i !== index) } })}>删除场景</Button></div></div>
        <div className={styles.twoColumns}>
          <IdentifierField label="sceneCode" value={scene.sceneCode} all={value.ai.scenes.map(row => row.sceneCode)} example={t('hostedCapabilities.sceneCodePlaceholder')} help={t('hostedCapabilities.sceneCodeHelp')} disabled={disabled} onChange={sceneCode => updateScene(index, { sceneCode })} />
          <label className={styles.field}><span>{t('hostedCapabilities.sceneNameLabel')} <FieldHelp label={t('hostedCapabilities.sceneNameLabel')} help={t('hostedCapabilities.sceneNameHelp')} /></span><Input value={scene.name} placeholder={t('hostedCapabilities.sceneNamePlaceholder')} disabled={disabled} onChange={event => updateScene(index, { name: event.target.value })} /></label>
          <label className={styles.field}><span>AI 类型</span><Select aria-label={`AI 类型 ${index + 1}`} value={scene.modality || 'chat'} disabled={disabled} options={[{ value: 'chat', label: '生文' }, { value: 'image', label: '生图' }]} onChange={value => {
            const modality = value as 'chat' | 'image';
            updateScene(index, { modality, model: modality === 'chat' ? '' : undefined, modelCatalogId: undefined });
          }} /></label>
          <div className={styles.field}><span>{scene.modality === 'image' ? '生图模型' : t('hostedCapabilities.modelIdLabel')} <span className={styles.requiredMark} aria-hidden="true">*</span> <FieldHelp label={t('hostedCapabilities.modelIdLabel')} help={t('hostedCapabilities.modelIdHelp')} /></span><HostedModelSelect capability={scene.modality === 'image' ? 'image' : 'text'} value={scene.modality === 'image' ? scene.modelCatalogId ?? '' : scene.model || ''} disabled={disabled} onChange={model => updateScene(index, scene.modality === 'image' ? { modelCatalogId: model.catalogId } : { model: model.modelId })} /></div>
        </div>
      </fieldset>;
      })}
      <Button disabled={disabled} icon={<Plus size={14} />} onClick={() => onChange({ ...value, ai: { ...value.ai, scenes: [...value.ai.scenes, { sceneCode: '', name: '', enabled: true, model: '', maxOutputTokens: 1024 }] } })}>添加 AI 场景</Button>
      <p className={styles.help}>启用 AI 时至少需要一个已启用场景。模型是否可用由服务端校验；关闭能力会保留已填写的场景。</p>
      <p className={styles.help}>{t('hostedCapabilities.aiModelHint')}</p>
    </section>
    <section className={styles.card}>
      <div className={styles.sectionHead}><div><h2>道具与兑换</h2><p>游戏通过 itemId 请求兑换；价格和数量以平台保存的配置为准。</p></div><Switch aria-label="启用道具" checked={value.items.enabled} disabled={disabled} onChange={enabled => onChange({ ...value, items: { ...value.items, enabled } })} /></div>
      {value.items.definitions.map((item, index) => {
        const originIndex = itemOrigins[index];
        const saved = originIndex === null ? undefined : savedConfig.items.definitions[originIndex];
        const isItemSaved = !!saved && JSON.stringify(item) === JSON.stringify(saved);
        const isSavingItem = savingItemIndex === index;
        return <fieldset className={styles.rowCard} key={index} disabled={disabled || isSavingItem}>
        <legend>道具 {index + 1}</legend>
        <div className={styles.sceneToolbar}><Switch aria-label={`启用道具 ${index + 1}`} checked={item.enabled} disabled={disabled || isSavingItem} onChange={enabled => updateItem(index, { enabled })} /><div><Button type={isItemSaved ? 'text' : 'primary'} className={isItemSaved ? styles.sceneSavedButton : styles.sceneSaveButton} loading={isSavingItem} disabled={disabled || isItemSaved} onClick={() => onSaveItem(index)}>{isItemSaved ? '✔ 已保存' : '保存'}</Button><Button danger disabled={disabled || isSavingItem} icon={<Trash2 size={14} />} onClick={() => onDeleteItem(index)}>删除道具</Button></div></div>
        <div className={styles.twoColumns}>
          <IdentifierField label="itemId" value={item.itemId} all={value.items.definitions.map(row => row.itemId)} example="health_potion" help={t('hostedCapabilities.itemIdHelp')} disabled={disabled} onChange={itemId => updateItem(index, { itemId })} />
          <label className={styles.field}>道具名称<Input value={item.name} disabled={disabled} onChange={event => updateItem(index, { name: event.target.value })} /></label>
          <label className={styles.field}>价格（KK）<InputNumber min={0} precision={0} step={1} value={item.price} disabled={disabled} onChange={value => updateItem(index, { price: value ?? -1 })} /></label>
          <label className={styles.field}>每次兑换数量<InputNumber min={1} precision={0} value={item.quantity} disabled={disabled} onChange={value => updateItem(index, { quantity: value ?? 0 })} /></label>
        </div>
      </fieldset>;
      })}
      <Button disabled={disabled} icon={<Plus size={14} />} onClick={onAddItem}>添加道具</Button>
      <p className={styles.help}>启用道具时至少需要一个已启用的定义；itemId 需唯一，数量为正整数。</p>
      <p className={styles.help}>{t('hostedCapabilities.itemPriceHint')}</p>
    </section>
    <section className={styles.card}><div className={styles.sectionHead}><div><h2>充值入口</h2><p>游戏可唤起 Funloom 充值流程，无需单独开启。</p></div><span>始终启用</span></div></section>
  </div>;
}
