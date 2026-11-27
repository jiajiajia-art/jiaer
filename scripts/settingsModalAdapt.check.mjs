/**
 * 回归：局内设置弹窗按游戏画布约束，禁止 70vh；底栏固定在弹窗外。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('SettingsModal_应按画布居中且勿用 vh 限高', () => {
  const css = read('src/components/Galgame/SettingsModal.module.css');
  const overlay = css.slice(css.indexOf('.overlay {'), css.indexOf('@keyframes fadeIn'));
  assert.match(overlay, /align-items:\s*center/);
  assert.match(overlay, /safe-area-inset-top/);
  assert.match(overlay, /safe-area-inset-bottom/);

  const modal = css.slice(css.indexOf('.modal {'), css.indexOf('@keyframes slideUp'));
  assert.match(modal, /max-height:\s*85%/);
  assert.match(modal, /width:\s*min\(22rem/);

  const body = css.slice(css.indexOf('.body {'), css.indexOf('.footer {'));
  assert.doesNotMatch(body, /70vh|100vh|dvh/);
  assert.match(body, /overflow:\s*auto/);

  const meterMatch = css.match(/\.meterValue\s*\{[^}]*color:\s*var\(--color-text\)[^}]*\}/);
  assert.ok(meterMatch, 'meterValue 须用 --color-text');
  assert.doesNotMatch(meterMatch[0], /--color-on-media/);
});

test('SettingsModal_完成按钮应在固定底栏', () => {
  const src = read('src/components/Galgame/SettingsModal.tsx');
  assert.match(src, /styles\.footer/);
  const footerIdx = src.indexOf('styles.footer');
  const doneIdx = src.indexOf('styles.doneButton');
  assert.ok(footerIdx > 0 && doneIdx > footerIdx);
});