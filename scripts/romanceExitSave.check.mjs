/**
 * 返回作品详情：三选一（保存并退出 / 不保存退出 / 取消）+ 通道落盘。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const src = (p) => readFileSync(join(romance, p), 'utf8');

test('romanceActiveSave_指纹与通道标记', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/romanceActiveSave.ts')).href);
  const game = {
    turnCount: 3,
    world: { time: '夜', location: '庄园' },
    player: { name: '蓝子矜' },
    journal: [1, 2],
  };
  assert.equal(mod.romanceProgressFingerprint(game), '3|夜|庄园|蓝子矜|2');
  mod.markRomanceLocalSaveLoaded('slot-a', game);
  assert.deepEqual(mod.getRomanceActiveSave(), {
    channel: 'local',
    slotId: 'slot-a',
    fingerprint: '3|夜|庄园|蓝子矜|2',
  });
  assert.equal(mod.romanceHasUnsavedProgress(game, false), false);
  assert.equal(mod.romanceHasUnsavedProgress({ ...game, turnCount: 4 }, false), true);
  assert.equal(mod.romanceHasUnsavedProgress(game, true), true);
  mod.markRomanceCloudSaveLoaded('cloud-1', game);
  assert.equal(mod.getRomanceActiveSave()?.channel, 'cloud');
  mod.markRomanceNewGameStarted(game);
  assert.equal(mod.getRomanceActiveSave()?.slotId, 'autosave');
  mod.setRomanceActiveSave(null);
});

test('romanceExitSave_提示文案与按通道保存', () => {
  const exit = src('lib/romanceExitSave.ts');
  assert.match(exit, /是否要保存当前进度？/);
  assert.match(exit, /当前没有新的进度/);
  assert.match(exit, /saveRomanceProgressForExit/);
  assert.match(exit, /discardRomanceProgressForExit/);
  assert.match(exit, /putCloudSave/);
  assert.match(exit, /markRomanceSavePersisted/);
  assert.match(exit, /channel === "local"/);
});

test('PlayerPlayChrome_三选一退出并按通道保存', () => {
  const chrome = src('components/PlayerPlayChrome.tsx');
  assert.match(chrome, /useTripleConfirm/);
  assert.match(chrome, /prepareRomanceExit/);
  assert.match(chrome, /saveRomanceProgressForExit/);
  assert.match(chrome, /discardRomanceProgressForExit/);
  assert.match(chrome, /保存并退出/);
  assert.match(chrome, /不保存退出/);
  assert.match(chrome, /取消/);
  assert.doesNotMatch(chrome, /先保存/);
  assert.doesNotMatch(chrome, /window\.confirm\(/);
});

test('GameShell_菜单返回详情同三选一', () => {
  const shell = src('components/GameShell.tsx');
  assert.match(shell, /useTripleConfirm/);
  assert.match(shell, /prepareRomanceExit/);
  assert.match(shell, /saveRomanceProgressForExit/);
  assert.match(shell, /discardRomanceProgressForExit/);
  assert.match(shell, /保存并退出/);
  assert.doesNotMatch(shell, /是否先保存\？可选择本地或云端档位/);
});

test('EditorKit_useTripleConfirm存在', () => {
  const kit = src('components/EditorKit.tsx');
  assert.match(kit, /export function useTripleConfirm/);
  assert.match(kit, /保存并退出/);
  assert.match(kit, /不保存退出/);
});
