/**
 * 功能注释：运营审核「预览表单」——展示待审建角字段并支持试填校验（仅预览内存）。
 */
import { useMemo, useState } from 'react';
import {
  buildRomanceFormPreviewModel,
  initialRomanceFormPreviewValues,
  validateRomanceFormPreviewDraft,
  type RomanceFormPreviewField,
} from '../../lib/romancePendingFormPreview';
import previewStyles from './PublishReviewAdminManager.module.css';

type Props = {
  content: unknown;
  fileId: string;
};

function FieldControl({
  field,
  value,
  error,
  onChange,
}: {
  field: RomanceFormPreviewField;
  value: string;
  error?: string;
  onChange: (next: string) => void;
}) {
  const disabled = field.locked;
  if (field.type === 'gender' || field.type === 'radio' || (field.type === 'select' && field.options?.length)) {
    const opts = field.options?.length ? field.options : field.type === 'gender' ? ['男', '女'] : [];
    return (
      <div className={previewStyles.tryField}>
        <div className={previewStyles.tryLabelRow}>
          <span>
            {field.label}
            {field.required ? <em className={previewStyles.req}>*</em> : null}
            {field.locked ? <span className={previewStyles.lock}>锁定</span> : null}
          </span>
        </div>
        <div className={previewStyles.seg} role="radiogroup" aria-label={field.label}>
          {opts.map((opt) => {
            const on = value === opt;
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={disabled}
                className={`${previewStyles.segBtn} ${on ? previewStyles.segOn : ''}`}
                onClick={() => onChange(opt)}
              >
                {opt}
              </button>
            );
          })}
        </div>
        {error ? <p className={previewStyles.err}>{error}</p> : null}
      </div>
    );
  }
  if (field.type === 'textarea') {
    return (
      <label className={previewStyles.tryField}>
        <span className={previewStyles.tryLabelRow}>
          <span>
            {field.label}
            {field.required ? <em className={previewStyles.req}>*</em> : null}
            {field.locked ? <span className={previewStyles.lock}>锁定</span> : null}
          </span>
        </span>
        <textarea
          className={previewStyles.input}
          rows={3}
          value={value}
          disabled={disabled}
          placeholder={field.placeholder}
          onChange={(e) => onChange(e.target.value)}
        />
        {error ? <p className={previewStyles.err}>{error}</p> : null}
      </label>
    );
  }
  return (
    <label className={previewStyles.tryField}>
      <span className={previewStyles.tryLabelRow}>
        <span>
          {field.label}
          {field.required ? <em className={previewStyles.req}>*</em> : null}
          {field.locked ? <span className={previewStyles.lock}>锁定</span> : null}
        </span>
      </span>
      <input
        className={previewStyles.input}
        type={field.type === 'number' ? 'number' : field.type === 'date' ? 'text' : 'text'}
        value={value}
        disabled={disabled}
        placeholder={field.placeholder}
        min={field.min}
        max={field.max}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <p className={previewStyles.err}>{error}</p> : null}
    </label>
  );
}

export default function RomancePendingFormPreview({ content, fileId }: Props) {
  const model = useMemo(() => buildRomanceFormPreviewModel(content), [content]);
  const [values, setValues] = useState(() => initialRomanceFormPreviewValues(model));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [checked, setChecked] = useState(false);

  const onValidate = () => {
    const next = validateRomanceFormPreviewDraft(model, values);
    setErrors(next);
    setChecked(true);
  };

  const onReset = () => {
    setValues(initialRomanceFormPreviewValues(model));
    setErrors({});
    setChecked(false);
  };

  return (
    <div className={previewStyles.preview} data-romance-form-preview="1">
      <p>
        待审快照试填 · 文件 ID <code>{fileId}</code>
      </p>
      <p>
        作品「{model.workName}」· {model.formTitle} · 共 {model.fields.length} 个可见字段（不写回作品）
      </p>
      {model.playerNote ? <p className={previewStyles.note}>{model.playerNote}</p> : null}

      <div className={previewStyles.tryForm}>
        {model.fields.map((field) => (
          <FieldControl
            key={field.key}
            field={field}
            value={values[field.key] ?? ''}
            error={errors[field.key]}
            onChange={(next) => {
              setValues((prev) => ({ ...prev, [field.key]: next }));
              if (errors[field.key]) setErrors((prev) => {
                const copy = { ...prev };
                delete copy[field.key];
                return copy;
              });
              setChecked(false);
            }}
          />
        ))}
        {model.fields.length === 0 ? <p>该待审稿未配置可见建角字段。</p> : null}
      </div>

      <div className={previewStyles.tryActions}>
        <button type="button" className={previewStyles.tryBtn} onClick={onValidate}>
          校验必填
        </button>
        <button type="button" className={previewStyles.tryBtnGhost} onClick={onReset}>
          恢复默认
        </button>
        {checked ? (
          <span className={Object.keys(errors).length ? previewStyles.err : previewStyles.ok}>
            {Object.keys(errors).length ? `未通过：${Object.keys(errors).length} 项` : '校验通过'}
          </span>
        ) : null}
      </div>
    </div>
  );
}
