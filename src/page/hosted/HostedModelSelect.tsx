import { useEffect, useState } from 'react';
import { Button, ConfigProvider, Select, theme } from 'antd';
import hostedGameApi, { type HostedTextModel } from '../../api/hostedGameApi';
import { hostedError, unwrapHosted } from './hostedSettings';
import styles from '../HostedGames.module.css';

export default function HostedModelSelect({ value, disabled, onChange }: {
  value: string; disabled: boolean; onChange: (value: string) => void;
}) {
  const [models, setModels] = useState<HostedTextModel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    hostedGameApi.models(controller.signal).then(response => {
      if (!controller.signal.aborted) setModels(unwrapHosted(response.data));
    }).catch(error => {
      if (!controller.signal.aborted) setError(hostedError(error));
    }).finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [retry]);
  const unavailable = !!value && !loading && !error && !models.some(model => model.modelId === value);
  const options = models.map(model => ({ value: model.modelId, label: model.displayName }));
  if (unavailable) options.unshift({ value, label: '当前所选模型（已不可用）' });
  return <ConfigProvider theme={{ algorithm: theme.darkAlgorithm, token: { colorPrimary: '#e74758', colorBgContainer: '#101317' } }}>
    <Select aria-label="AI 模型" value={value || undefined} disabled={disabled || loading || !!error}
      loading={loading} showSearch optionFilterProp="label" style={{ width: '100%' }}
      placeholder="请选择平台已启用的生文模型" status={unavailable ? 'error' : undefined}
      options={options.map(option => ({ ...option, disabled: unavailable && option.value === value }))}
      onChange={onChange} />
    <small className={unavailable || error ? styles.identifierError : styles.identifierHint} role={unavailable || error ? 'alert' : undefined}>
      {error || (unavailable ? '当前模型已停用、未定价或渠道不可用，请重新选择。' : !loading && !models.length ? '暂无可用生文模型，请联系平台管理员启用并发布定价。' : '费用按实际用量结算。')}
    </small>
    <Button type="link" size="small" disabled={disabled || loading} onClick={() => setRetry(value => value + 1)}>刷新模型列表</Button>
  </ConfigProvider>;
}
