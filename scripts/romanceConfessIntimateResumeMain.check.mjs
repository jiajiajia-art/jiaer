/**
 * 功能注释：人脉档案触发表白/亲密后，「继续」须关档案并回主剧情，不得停在人物档案。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('openPerson_提供resumeMainStory关档案并回主剧情', () => {
  const src = read('Romance/src/lib/openPerson.ts');
  assert.match(src, /export function closePerson/);
  assert.match(src, /export function resumeMainStory/);
  assert.match(src, /star:closeperson/);
  assert.match(src, /star:resumemain/);
});

test('PersonProfile_表白亲密点选时先resumeMainStory', () => {
  const profile = read('Romance/src/components/PersonProfile.tsx');
  assert.match(profile, /import \{ openPerson, resumeMainStory \} from "\.\.\/lib\/openPerson"/);
  assert.match(profile, /resumeMainStory\(\);\s*\n\s*simConfess\(pid, nm\)/);
  assert.match(profile, /resumeMainStory\(\);\s*\n\s*simIntimate\(pid, nm\)/);
  assert.doesNotMatch(profile, /onClick=\{\(\) => simConfess\(pid, nm\)\}/);
  assert.doesNotMatch(profile, /onClick=\{\(\) => simIntimate\(pid, nm\)\}/);
});

test('GameShell_继续按钮对resumeMain弹窗回主剧情', () => {
  const shell = read('Romance/src/components/GameShell.tsx');
  assert.match(shell, /star:resumemain/);
  assert.match(shell, /const dismissPopup = useCallback/);
  assert.match(shell, /popup\?\.resumeMain/);
  assert.match(shell, /resumeMainStory\(\)/);
  assert.match(shell, /onClick=\{dismissPopup\}/);
  assert.match(shell, /onClose=\{dismissPopup\}/);
});

test('GameContext_表白亲密弹窗带resumeMain标记', () => {
  const ctx = read('Romance/src/store/GameContext.tsx');
  const types = read('Romance/src/store/gameCtx.ts');
  assert.match(types, /resumeMain\?: boolean/);
  assert.match(ctx, /resumeMain: true/);
  assert.match(ctx, /\^\(confess\|intimate\)-/);
  assert.match(ctx, /srcId: `confess-\$\{pid\}`/);
  assert.match(ctx, /srcId: `intimate-\$\{pid\}`/);
});

test('NpcTab与EntityText监听star_closeperson', () => {
  assert.match(read('Romance/src/components/NpcTab.tsx'), /star:closeperson/);
  assert.match(read('Romance/src/components/EntityText.tsx'), /star:closeperson/);
  assert.match(read('Romance/src/components/NewcomerCards.tsx'), /star:closeperson/);
});
