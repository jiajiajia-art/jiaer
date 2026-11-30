/**
 * 正式进局：先选「新开一局 / 读取存档」；无档时读取置灰；读档不走人设。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, 'Romance/src', p), 'utf8');

test('PlayEntryChoice_文案与无存档置灰', () => {
  const page = src('components/PlayEntryChoice.tsx');
  assert.match(page, /选择开局方式/);
  assert.match(page, /新开一局/);
  assert.match(page, /读取存档/);
  assert.match(page, /暂无可用存档/);
  assert.match(page, /disabled=\{probing \|\| !hasSaves\}/);
  assert.match(page, /listSaves/);
  assert.match(page, /cloudList/);
});

test('CharacterCreate_正式游玩先进开局选择再进人设或读档', () => {
  const create = src('components/CharacterCreate.tsx');
  assert.match(create, /PlayEntryChoice/);
  assert.match(create, /entryPhase/);
  assert.match(create, /formalPlay \? "choice"/);
  assert.match(create, /onNewGame/);
  assert.match(create, /onLoadSave/);
  // 功能注释：关掉读档必须回到开局方式，禁止直接弹人设
  assert.match(create, /setEntryPhase\(formalPlay \? "choice"/);
  // 功能注释：作者预览仍直接建角，不强制开局选择
  assert.match(create, /previewing/);
});

test('ContinueSavePicker_读档时绑定本地或云通道', () => {
  const picker = src('components/ContinueSavePicker.tsx');
  assert.match(picker, /markRomanceLocalSaveLoaded/);
  assert.match(picker, /markRomanceCloudSaveLoaded/);
  assert.match(picker, /title="读取存档"/);
});

test('GameContext_新开局标记本机自动档通道', () => {
  const ctx = src('store/GameContext.tsx');
  assert.match(ctx, /markRomanceNewGameStarted/);
});
