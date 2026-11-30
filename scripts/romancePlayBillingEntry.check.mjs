/**
 * 剧本游玩入口计费：详情正式=KK(play_*)；创作台测玩=织梦豆(create_*)。
 */
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';
import {
  buildRomanceCreatorPlayPath,
  buildRomanceFormalPlayPath,
} from '../src/utils/creatorContinuePlay.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const load = (p) => import(pathToFileURL(join(romance, p)).href);

test('路径_正式无testMode_测玩有testMode', () => {
  assert.equal(buildRomanceFormalPlayPath('g1'), '/romance/?play=1&fileId=g1');
  assert.equal(buildRomanceFormalPlayPath('g1', 'continue'), '/romance/?play=1&fileId=g1&continue=1');
  assert.match(buildRomanceCreatorPlayPath('g1'), /testMode=creator/);
  assert.match(buildRomanceCreatorPlayPath('g1', 'continue'), /testMode=creator/);
  assert.ok(!buildRomanceFormalPlayPath('g1').includes('testMode'));
});

test('aiTrace_正式play_text_测玩create_text', async () => {
  const mod = await load('lib/aiTrace.ts');
  const formal = mod.aiTraceBody('text', { search: '?play=1&fileId=g1', feature: 'play:chat' });
  assert.equal(formal.scene, 'play_text');
  assert.equal(formal.fileId, 'g1');

  const testPlay = mod.aiTraceBody('text', {
    search: '?play=1&fileId=g1&testMode=creator',
    feature: 'play:chat',
  });
  assert.equal(testPlay.scene, 'create_text');
  assert.equal(testPlay.fileId, 'g1');

  const testContinue = mod.aiTraceBody('text', {
    search: '?play=1&fileId=g1&testMode=creator&continue=1',
    feature: 'play:chat',
  });
  assert.equal(testContinue.scene, 'create_text');
});

test('isRomanceCreatorTestEntry_只认testMode', async () => {
  const mod = await load('lib/romancePlayBillingEntry.ts');
  assert.equal(mod.isRomanceCreatorTestEntry('?play=1&fileId=g1'), false);
  assert.equal(mod.isRomanceCreatorTestEntry('?play=1&fileId=g1&testMode=creator'), true);
  assert.equal(mod.isRomanceCreatorTestEntry('?play=1&fileId=g1&testMode=creator&continue=1'), true);
});

test('resolveRomancePlayStorageGameId_测玩用独立命名空间', async () => {
  const mod = await load('lib/romancePlayBillingEntry.ts');
  assert.equal(mod.resolveRomancePlayStorageGameId('g1', '?play=1&fileId=g1'), 'g1');
  assert.equal(
    mod.resolveRomancePlayStorageGameId('g1', '?play=1&fileId=g1&testMode=creator'),
    `g1${mod.ROMANCE_CREATOR_TEST_SAVE_SUFFIX}`,
  );
  assert.equal(mod.resolveRomancePlayStorageGameId('', '?testMode=creator'), 'local');
});
