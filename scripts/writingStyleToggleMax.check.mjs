import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  clampWritingStyleIds,
  toggleWritingStyleId,
  writingStyleSummary,
  WRITING_STYLE_TOGGLE_MAX,
} from '../src/lib/galgame/writingStylePresets.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('wenfeng max 3', () => {
  assert.equal(WRITING_STYLE_TOGGLE_MAX, 3);
  assert.deepEqual(clampWritingStyleIds(['a','a','b','c','d']), ['a','b','c']);
  assert.deepEqual(toggleWritingStyleId(['a','b','c'], 'd', true), ['a','b','c']);
  assert.deepEqual(toggleWritingStyleId(['a','b','c'], 'b', false), ['a','c']);
  assert.deepEqual(toggleWritingStyleId(['a','b'], 'c', true), ['a','b','c']);
  assert.equal(writingStyleSummary(['a','b'], [{id:'a',label:'A'},{id:'b',label:'B'}]), 'A · B');
});

test('ui wiring', () => {
  assert.match(read('src/lib/galgame/writingStylePresets.ts'), /WRITING_STYLE_TOGGLE_MAX = 3/);
  assert.match(read('Romance/src/components/GameShell.tsx'), /WritingStylePresetPicker/);
  assert.match(read('Romance/src/components/WritingStylePresetPicker.tsx'), /WRITING_STYLE_TOGGLE_MAX/);
  assert.match(read('Romance/src/components/ModEditorPanel.tsx'), /defaultWritingStyleIds/);
  assert.match(read('Romance/src/mods/types.ts'), /defaultWritingStyleIds/);
  assert.match(read('Romance/src/lib/store.ts'), /defaultWritingStyleIds/);
  assert.match(read('src/components/Galgame/panels/SystemsPanel.tsx'), /WRITING_STYLE_TOGGLE_MAX/);
});
