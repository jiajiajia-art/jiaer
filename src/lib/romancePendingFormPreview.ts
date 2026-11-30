/**
 * 功能注释：运营「预览表单」——从待审 Romance 快照抽出建角字段（顺序/默认/必填），
 * 支持试填校验；试填只在预览内存，不回写作品。
 */

export type RomanceFormPreviewFieldType = 'text' | 'textarea' | 'select' | 'radio' | 'number' | 'date' | 'gender';

export type RomanceFormPreviewField = {
  key: string;
  label: string;
  type: RomanceFormPreviewFieldType;
  required: boolean;
  locked: boolean;
  hidden: boolean;
  defaultValue: string;
  options?: string[];
  placeholder?: string;
  min?: number;
  max?: number;
};

export type RomanceFormPreviewModel = {
  workName: string;
  formTitle: string;
  playerNote: string;
  fields: RomanceFormPreviewField[];
};

function asRec(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {};
}

function asArr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

function str(v: unknown): string {
  return typeof v === 'string' ? v.trim() : typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
}

function bool(v: unknown): boolean {
  return v === true;
}

/** 功能注释：待审包可能是 {mod}/{draft}/裸 content；统一找到 creation 与作品名 */
export function extractRomancePendingCreation(content: unknown): {
  workName: string;
  creation: Record<string, unknown>;
} {
  const root = asRec(content);
  const mod = asRec(root.mod);
  const draft = asRec(root.draft);
  const bare = Object.keys(mod).length ? mod : root;
  const modContent = asRec(bare.content);
  const draftContent = asRec(draft.content);
  const creation = asRec(
    draftContent.creation || modContent.creation || asRec(root.content).creation || root.creation,
  );
  const workName =
    str(draft.name) || str(bare.name) || str(modContent.name) || str(root.name) || '未命名作品';
  return { workName, creation };
}

function normalizeGenderOptions(options: unknown): string[] {
  const list = asArr(options).map(str).filter(Boolean);
  const base = ['男', '女'];
  const extra = list.filter((x) => x !== '男' && x !== '女');
  return [...base, ...extra];
}

function builtinCfg(
  builtin: Record<string, unknown>,
  key: string,
): { label?: string; value?: string; locked?: boolean; hidden?: boolean; options?: string[]; min?: number; max?: number } {
  const raw = builtin[key];
  if (typeof raw === 'string') return { value: raw };
  const o = asRec(raw);
  return {
    label: str(o.label) || undefined,
    value: str(o.value) || undefined,
    locked: bool(o.locked),
    hidden: bool(o.hidden),
    options: asArr(o.options).map(str).filter(Boolean),
    min: typeof o.min === 'number' ? o.min : undefined,
    max: typeof o.max === 'number' ? o.max : undefined,
  };
}

/**
 * 功能注释：按建角实际顺序展开系统四项 + 自定义 fields（跳过 hidden）。
 * 系统项姓名/性别/年龄必填；生日按是否配置锁定/隐藏处理。
 */
export function buildRomanceFormPreviewModel(content: unknown): RomanceFormPreviewModel {
  const { workName, creation } = extractRomancePendingCreation(content);
  const builtin = asRec(creation.builtin);
  const fields: RomanceFormPreviewField[] = [];

  const nameCfg = builtinCfg(builtin, 'name');
  if (!nameCfg.hidden) {
    fields.push({
      key: 'name',
      label: nameCfg.label || '姓名',
      type: 'text',
      required: true,
      locked: !!nameCfg.locked,
      hidden: false,
      defaultValue: nameCfg.value || '',
      placeholder: '须有名有姓',
    });
  }

  const genderCfg = builtinCfg(builtin, 'gender');
  if (!genderCfg.hidden) {
    fields.push({
      key: 'gender',
      label: genderCfg.label || '性别',
      type: 'gender',
      required: true,
      locked: !!genderCfg.locked,
      hidden: false,
      defaultValue: genderCfg.value || '',
      options: normalizeGenderOptions(genderCfg.options?.length ? genderCfg.options : undefined),
    });
  }

  const ageCfg = builtinCfg(builtin, 'age');
  if (!ageCfg.hidden) {
    fields.push({
      key: 'age',
      label: ageCfg.label || '年龄',
      type: 'number',
      required: true,
      locked: !!ageCfg.locked,
      hidden: false,
      defaultValue: ageCfg.value || str(creation.fixedAge) || '',
      min: ageCfg.min,
      max: ageCfg.max,
      placeholder: '年龄',
    });
  }

  const birthdayCfg = builtinCfg(builtin, 'birthday');
  if (!birthdayCfg.hidden) {
    fields.push({
      key: 'birthday',
      label: birthdayCfg.label || '生日',
      type: 'date',
      required: false,
      locked: !!birthdayCfg.locked,
      hidden: false,
      defaultValue: birthdayCfg.value || '',
      placeholder: '月/日（选填）',
    });
  }

  for (const raw of asArr(creation.fields)) {
    const f = asRec(raw);
    const id = str(f.id);
    if (!id) continue;
    if (bool(f.hidden)) continue;
    const typeRaw = str(f.type) || 'text';
    const type: RomanceFormPreviewFieldType =
      typeRaw === 'textarea' ||
      typeRaw === 'select' ||
      typeRaw === 'radio' ||
      typeRaw === 'number' ||
      typeRaw === 'date'
        ? typeRaw
        : 'text';
    fields.push({
      key: `extra:${id}`,
      label: str(f.label) || id,
      type,
      required: bool(f.required),
      locked: bool(f.locked),
      hidden: false,
      defaultValue: str(f.init),
      options: asArr(f.options).map(str).filter(Boolean),
      placeholder: str(f.placeholder) || undefined,
      min: typeof f.min === 'number' ? f.min : undefined,
      max: typeof f.max === 'number' ? f.max : undefined,
    });
  }

  return {
    workName,
    formTitle: str(creation.formTitle) || '建角表单',
    playerNote: str(creation.playerNote),
    fields,
  };
}

/** 功能注释：试填校验——必填空、数字范围；返回 fieldKey → 错误文案 */
export function validateRomanceFormPreviewDraft(
  model: RomanceFormPreviewModel,
  values: Record<string, string>,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of model.fields) {
    if (field.hidden || field.locked) continue;
    const v = String(values[field.key] ?? '').trim();
    if (field.required && !v) {
      errors[field.key] = `请填写${field.label}`;
      continue;
    }
    if (!v) continue;
    if (field.type === 'number') {
      const n = Number(v);
      if (!Number.isFinite(n)) {
        errors[field.key] = `${field.label}须为数字`;
        continue;
      }
      if (typeof field.min === 'number' && n < field.min) {
        errors[field.key] = `${field.label}不能小于 ${field.min}`;
      } else if (typeof field.max === 'number' && n > field.max) {
        errors[field.key] = `${field.label}不能大于 ${field.max}`;
      }
    }
    if (field.type === 'gender' && field.options?.length && !field.options.includes(v)) {
      errors[field.key] = `请选择有效的${field.label}`;
    }
  }
  return errors;
}

/** 功能注释：用字段默认值生成初始试填表 */
export function initialRomanceFormPreviewValues(model: RomanceFormPreviewModel): Record<string, string> {
  const out: Record<string, string> = {};
  for (const field of model.fields) {
    out[field.key] = field.defaultValue || '';
  }
  return out;
}
