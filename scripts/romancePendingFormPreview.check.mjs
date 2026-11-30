/**
 * 运营审核：待审建角表单预览解析与试填校验；预览游戏入口仍读待审快照。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildRomanceFormPreviewModel,
  initialRomanceFormPreviewValues,
  validateRomanceFormPreviewDraft,
} from '../src/lib/romancePendingFormPreview.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const sample = {
  mod: {
    id: 'taisho',
    name: '大正华族',
    content: {
      creation: {
        formTitle: '入学登记',
        playerNote: '请如实填写。',
        builtin: {
          name: { value: '白川秀子', locked: false },
          gender: { value: '女', options: ['男', '女'] },
          age: { value: '43', min: 10, max: 80 },
          birthday: { hidden: true },
        },
        fields: [
          { id: 'title', label: '爵位', type: 'text', required: true, init: '伯爵夫人' },
          { id: 'house', label: '所属', type: 'select', options: ['白川家', '别家'], init: '白川家' },
        ],
      },
    },
  },
};

test('buildRomanceFormPreviewModel_按顺序展开系统项与自定义字段', () => {
  const model = buildRomanceFormPreviewModel(sample);
  assert.equal(model.workName, '大正华族');
  assert.equal(model.formTitle, '入学登记');
  assert.equal(model.playerNote, '请如实填写。');
  const keys = model.fields.map((f) => f.key);
  assert.deepEqual(keys, ['name', 'gender', 'age', 'extra:title', 'extra:house']);
  assert.equal(model.fields.find((f) => f.key === 'birthday'), undefined);
  assert.equal(model.fields.find((f) => f.key === 'name')?.defaultValue, '白川秀子');
  assert.equal(model.fields.find((f) => f.key === 'extra:title')?.required, true);
});

test('validateRomanceFormPreviewDraft_必填空与年龄范围', () => {
  const model = buildRomanceFormPreviewModel(sample);
  const values = initialRomanceFormPreviewValues(model);
  values['extra:title'] = '';
  values.age = '9';
  const errors = validateRomanceFormPreviewDraft(model, values);
  assert.match(errors['extra:title'] || '', /爵位/);
  assert.match(errors.age || '', /不能小于/);
  values['extra:title'] = '伯爵夫人';
  values.age = '43';
  assert.deepEqual(validateRomanceFormPreviewDraft(model, values), {});
});

test('PublishReviewAdminManager_预览表单用试填组件_预览游戏走reviewPreview', () => {
  const src = readFileSync(join(root, 'src/components/Admin/PublishReviewAdminManager.tsx'), 'utf8');
  assert.match(src, /RomancePendingFormPreview/);
  assert.match(src, /reviewPreview=1/);
  assert.match(src, /getRomancePendingReviewContent/);
  assert.doesNotMatch(src, /summarizeRomancePending/);
});

test('Opening_审核预览开场有高度与进入游戏条', () => {
  const opening = readFileSync(join(root, 'Romance/src/components/Opening.tsx'), 'utf8');
  const app = readFileSync(join(root, 'Romance/src/App.tsx'), 'utf8');
  assert.match(opening, /data-opening-enter-bar="1"/);
  assert.match(opening, /min-h-\[16rem\]/);
  assert.match(opening, /absolute inset-0/);
  assert.match(app, /data-opening-stage="1"/);
});
