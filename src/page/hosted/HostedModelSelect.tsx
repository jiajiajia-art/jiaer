import { useEffect, useState } from 'react';
import { Button, Select } from 'antd';
import hostedGameApi, { type HostedModel } from '../../api/hostedGameApi';
import { hostedError, unwrapHosted } from './hostedSettings';
import styles from '../HostedGames.module.css';

export default function HostedModelSelect({ value, capability, disabled, onChange }: {
  value: string | number; capability: 'text' | 'image'; disabled: boolean; onChange: (model: HostedModel) => void;
}) {
  const [models, setModels] = useState<HostedModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    hostedGameApi.models(capability, controller.signal).then(response => {
      if (!controller.signal.aborted) setModels(unwrapHosted(response.data));
    }).catch(error => {
      if (!controller.signal.aborted) setError(hostedError(error));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [capability, retry]);
  const modelValue = String(value ?? '');
  const unavailable = !!modelValue && !loading && !error && !models.some(model => String(capability === 'text' ? model.modelId : model.catalogId) === modelValue);
  const options = models.map(model => ({ value: String(capability === 'text' ? model.modelId : model.catalogId), label: model.displayName }));
  if (unavailable) options.unshift({ value: modelValue, label: '当前所选模型（已不可用）' });
  return <>
    <Select aria-label={capability === 'text' ? '生文模型' : '生图模型'} value={modelValue || undefined} disabled={disabled || loading || !!error}
      loading={loading} showSearch optionFilterProp="label" style={{ width: '100%' }}
      placeholder={`请选择平台已启用的${capability === 'text' ? '生文' : '生图'}模型`} status={unavailable ? 'error' : undefined}
      options={options.map(option => ({ ...option, disabled: unavailable && option.value === modelValue }))}
      onChange={selected => {
        const model = models.find(item => String(capability === 'text' ? item.modelId : item.catalogId) === selected);
        if (model) onChange(model);
      }} />
    <small className={unavailable || error ? styles.identifierError : styles.identifierHint} role={unavailable || error ? 'alert' : undefined}>
      {error || (unavailable ? '当前模型已停用、未定价或渠道不可用，请重新选择。' : !loading && !models.length ? `暂无可用${capability === 'text' ? '生文' : '生图'}模型，请联系平台管理员启用并发布定价。` : '费用按实际用量结算。')}
    </small>
    <Button type="link" size="small" disabled={disabled || loading} onClick={() => setRetry(value => value + 1)}>刷新模型列表</Button>
  </>;
}
