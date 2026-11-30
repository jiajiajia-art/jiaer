/**
 * 角色编辑页「性别」选中态：主题红底白字 + 勾；未选浅底深字浅灰边。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'Romance/src/components/ModEditorPanel.tsx'), 'utf8');

/** 截取人物卡性别 radiogroup 片段，避免误匹配别处按钮 */
function genderRadiogroupBlock() {
  const start = src.indexOf('aria-label="性别（必填，选项来自建角字段）"');
  assert.ok(start > 0, '找不到性别 radiogroup');
  const end = src.indexOf('</fieldset>', start);
  assert.ok(end > start, '性别 fieldset 未闭合');
  return src.slice(start, end);
}

test('角色编辑_性别选中态用主题红底白字勾选_未选浅底深字边框', () => {
  const block = genderRadiogroupBlock();
  assert.match(block, /const on = n\.gender === g/);
  assert.match(block, /bg-coral text-white/);
  assert.match(block, /IconCheck/);
  assert.match(block, /border border-line\/80 bg-paper\/90 text-ink/);
  // 禁止旧的「选中也是浅纸色」——看不出当前项
  assert.doesNotMatch(block, /n\.gender === g \? "bg-paper text-ink/);
});

test('角色编辑_性别切换仍写回单一 gender 字段', () => {
  const block = genderRadiogroupBlock();
  assert.match(block, /onClick=\{\(\) => setNpc\(i, \{ gender: g \}\)\}/);
  assert.match(block, /aria-checked=\{on\}/);
});
