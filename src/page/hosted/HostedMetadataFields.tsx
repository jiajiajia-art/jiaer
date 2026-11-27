import { useEffect, useState } from 'react';
import { Alert, Button, Input, Spin } from 'antd';
import ContentAudienceField from '../../components/ContentAudienceField';
import SimpleRichTextEditor from '../../components/Common/SimpleRichTextEditor';
import gameTagsApi from '../../api/gameTags/gameTagsApi';
import type { HostedAudience } from '../../api/hostedGameApi';
import { NOVEL_DESCRIPTION_MAX_LENGTH } from '../../utils/gameDescriptionHtml';
import { flattenThemeTags, useLocalizedThemeTags, type FlatThemeTag } from '../../utils/themeTags';
import { hostedError } from './hostedSettings';
import styles from '../HostedGames.module.css';

export interface HostedMetadata { title: string; audienceType: HostedAudience | null; tagIds: number[] }

export default function HostedMetadataFields({ value, onChange, disabled, description, onDescriptionChange }: {
  value: HostedMetadata;
  onChange: (next: HostedMetadata) => void;
  disabled?: boolean;
  description?: string;
  onDescriptionChange?: (next: string) => void;
}) {
  const [tags, setTags] = useState<FlatThemeTag[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const localizedTags = useLocalizedThemeTags(tags);
  useEffect(() => {
    let alive = true;
    setLoading(true); setError('');
    gameTagsApi.getGameTagsTree().then(response => {
      if (!response.data.success) throw new Error('标签加载失败，请重试');
      if (alive) setTags(flattenThemeTags(response.data.data || []));
    }).catch(error => { if (alive) setError(hostedError(error)); }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [retry]);
  return <div className={styles.formGrid}>
    <label className={styles.field}><span>游戏名称 <span className={styles.requiredMark} aria-hidden="true">*</span></span><Input value={value.title} maxLength={80} showCount required disabled={disabled} onChange={event => onChange({ ...value, title: event.target.value })} /></label>
    {onDescriptionChange && <div className={styles.field}>
      <span>游戏简介 <span className={styles.optionalHint}>（可选）</span></span>
      <SimpleRichTextEditor
        className={styles.darkDescriptionEditor}
        value={description || ''}
        onChange={onDescriptionChange}
        disabled={disabled}
        maxPlainLength={NOVEL_DESCRIPTION_MAX_LENGTH}
        placeholder={`介绍你的游戏（最多 ${NOVEL_DESCRIPTION_MAX_LENGTH} 字）`}
      />
    </div>}
    <div className={styles.field}><span>作品分类 <span className={styles.optionalHint}>（可选）</span></span><ContentAudienceField value={value.audienceType} required={false} disabled={disabled} onChange={audienceType => onChange({ ...value, audienceType })} /></div>
    <div className={styles.field}>
      <span>作品标签 <span className={styles.optionalHint}>（可选）</span>（最多 1 个）</span>
      {loading ? <Spin size="small" /> : <div className={styles.metadataTagGrid} role="group" aria-label="作品标签">
        {localizedTags.map(tag => {
          const selected = value.tagIds.includes(tag.id);
          return <button
            key={tag.id}
            type="button"
            className={selected ? styles.metadataTagSelected : styles.metadataTagChoice}
            aria-pressed={selected}
            disabled={disabled || !!error}
            onClick={() => onChange({ ...value, tagIds: selected ? [] : [tag.id] })}
          >{tag.name}</button>;
        })}
      </div>}
    </div>
    {error && <Alert type="error" title="标签加载失败" description={error} action={<Button onClick={() => setRetry(value => value + 1)}>重试</Button>} />}
    <p className={styles.help}>首次创建可暂不选择分类和标签；发布前需保存作品分类及 1 个标签。名称、分类和标签可在设置页修改。</p>
  </div>;
}
