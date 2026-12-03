/**
 * 正式进局：存档选择在作品详情页完成；进局后不再展示「选择开局方式」。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, 'Romance/src', p), 'utf8');
const main = (p) => readFileSync(join(root, p), 'utf8');

test('GameDetail_剧本在详情页选择本地或云存档', () => {
  const page = main('src/page/GameDetail.tsx');
  assert.match(page, /RomanceDetailSavePicker/);
  assert.match(page, /writeRomancePlayHandoff/);
  assert.match(page, /openRomanceSavePicker/);
  assert.match(page, /handleRomanceContinue/);
  assert.match(page, /handleRomanceStartNew/);
});

test('CharacterCreate_不再渲染开局方式选择', () => {
  const create = src('components/CharacterCreate.tsx');
  assert.doesNotMatch(create, /PlayEntryChoice/);
  assert.doesNotMatch(create, /选择开局方式/);
  assert.match(create, /takeRomancePlayHandoff/);
  assert.match(create, /parseRomancePlayIntent/);
  assert.match(create, /ContinueSavePicker/);
});

test('ContinueSavePicker_读档时绑定本地或云通道', () => {
  const picker = src('components/ContinueSavePicker.tsx');
  assert.match(picker, /markRomanceLocalSaveLoaded/);
  assert.match(picker, /markRomanceCloudSaveLoaded/);
  assert.match(picker, /读取存档|选择开局存档/);
});

test('GameContext_新开局标记存档通道', () => {
  const ctx = src('store/GameContext.tsx');
  assert.match(ctx, /markRomanceNewGameStarted/);
});
