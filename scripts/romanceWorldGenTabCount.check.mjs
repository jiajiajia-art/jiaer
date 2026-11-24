/**
 * 编辑器计数徽标在选中和未选中时都使用独立的高对比配色。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const panel = readFileSync(join(root, 'Romance/src/components/ModEditorPanel.tsx'), 'utf8');
const css = readFileSync(join(root, 'Romance/src/index.css'), 'utf8');

test('页签徽标_未选中为酒红底白字_选中为白底酒红字', () => {
  const badgeClasses = panel.match(/className="(wg-tab-count[^"]*)"/)?.[1];
  assert.ok(badgeClasses);
  assert.doesNotMatch(badgeClasses, /\b(?:bg-|text-(?:white|jade))/);
  assert.match(css, /\.mod-editor-root \.wg-tab-count\s*\{\s*background-color: #6e1228;\s*color: #fff;/);
  assert.match(css, /\.mod-editor-root button\[aria-pressed="true"\] \.wg-tab-count\s*\{\s*background-color: #fff;\s*color: #6e1228;/);
});
