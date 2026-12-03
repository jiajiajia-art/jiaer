/**
 * 剧本详情「继续游戏」：有档双按钮 + continue/new URL + 读档面板本地/云分栏
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  buildRomancePlayPath,
  parseRomancePlayIntent,
} from '../Romance/src/lib/romanceDetailPlay.ts';
import { buildRomanceCreatorPlayPath } from '../src/utils/creatorContinuePlay.ts';
import { romanceHasPlayableSaves } from '../src/utils/romanceDetailSaves.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('buildRomancePlayPath_continue与new带参_play默认无额外参', () => {
  assert.equal(buildRomancePlayPath('g1'), '/romance/?play=1&fileId=g1');
  assert.equal(buildRomancePlayPath('g1', 'continue'), '/romance/?play=1&fileId=g1&continue=1');
  assert.equal(buildRomancePlayPath('g1', 'new'), '/romance/?play=1&fileId=g1&new=1');
  // 功能注释：创作台测玩必须带 testMode=creator，与正式详情路径分流计费
  assert.equal(
    buildRomanceCreatorPlayPath('g1', 'continue'),
    '/romance/?play=1&fileId=g1&testMode=creator&continue=1',
  );
  assert.notEqual(buildRomanceCreatorPlayPath('g1'), buildRomancePlayPath('g1'));
});

test('parseRomancePlayIntent_从query识别continue与new', () => {
  assert.equal(parseRomancePlayIntent('?play=1&fileId=x&continue=1'), 'continue');
  assert.equal(parseRomancePlayIntent('?play=1&fileId=x&new=1'), 'new');
  assert.equal(parseRomancePlayIntent('?play=1&fileId=x'), 'play');
});

test('GameDetail_有档时优先继续游戏并提供开始新游戏', () => {
  const src = read('src/page/GameDetail.tsx');
  assert.match(src, /romanceHasPlayableSaves/);
  assert.match(src, /utils\/romanceDetailSaves/);
  assert.match(src, /useRomanceContinueActions/);
  assert.match(src, /handleRomanceContinue/);
  assert.match(src, /handleRomanceStartNew/);
  assert.match(src, /gameDetail\.continueGame/);
  assert.match(src, /gameDetail\.startNewGame/);
  assert.match(src, /RomanceDetailSavePicker/);
  assert.match(src, /writeRomancePlayHandoff/);
  assert.match(src, /openRomanceSavePicker/);
  assert.match(src, /launchRomancePlay\(kind === ['"]new['"] \? ['"]new['"] : ['"]continue['"]\)/);
  assert.match(src, /buildRomanceFormalPlayPath/);
  // 功能注释：正式进局必须走 Formal；Creator 仅允许出现在注释对照里
  assert.match(src, /navigate\(buildRomanceFormalPlayPath/);
  assert.doesNotMatch(src, /navigate\(buildRomanceCreatorPlayPath/);
});

test('继续体验_加载提示与失败重试', () => {
  const galgame = read('src/page/Galgame.tsx');
  assert.match(galgame, /PlayBootLoading/);
  assert.match(galgame, /bootError/);
  assert.match(galgame, /retryBootSession/);
  assert.match(galgame, /loadingGame|loadGameFailed|loadPlayProgressFailed/);
  const detail = read('src/page/GameDetail.tsx');
  assert.match(detail, /bootError/);
  const boot = read('Romance/src/components/PlayerPlayBootstrap.tsx');
  assert.match(boot, /正在加载游玩进度/);
  assert.match(boot, /重试/);
  const picker = read('Romance/src/components/ContinueSavePicker.tsx');
  assert.match(picker, /正在加载游玩进度/);
});

test('romanceHasPlayableSaves_空fileId为false', async () => {
  assert.equal(await romanceHasPlayableSaves(''), false);
  assert.equal(await romanceHasPlayableSaves('   '), false);
});

test('ContinueSavePicker_本地云存档分栏读取', () => {
  const src = read('Romance/src/components/ContinueSavePicker.tsx');
  assert.match(src, /本地存档/);
  assert.match(src, /云存档/);
  assert.match(src, /cloudList|cloudGet|cloudListWithQuota/);
  assert.match(src, /listSaves/);
  assert.doesNotMatch(src, /syncCloudSaves\(\)/);
});

test('ContinueSavePicker_开新局已有档可读取空位可开新', () => {
  const src = read('Romance/src/components/ContinueSavePicker.tsx');
  assert.match(src, /mode === ["']new["']|isNew/);
  assert.match(src, /onSelectNew/);
  assert.match(src, /读取/);
  assert.match(src, /在此开新/);
  assert.doesNotMatch(src, /清空开新/);
  assert.match(src, /选择开局存档/);
});

test('CharacterCreate_正式进局消费详情handoff不再选开局方式', () => {
  const src = read('Romance/src/components/CharacterCreate.tsx');
  assert.doesNotMatch(src, /PlayEntryChoice/);
  assert.match(src, /takeRomancePlayHandoff/);
  assert.match(src, /ContinueSavePicker/);
  assert.match(src, /entryPhase/);
  assert.match(src, /loadState/);
  assert.match(src, /markRomanceNewGameTarget/);
  assert.match(src, /parseRomancePlayIntent/);
});

test('GameDetail_剧本详情页打开存档选择', () => {
  const src = read('src/page/GameDetail.tsx');
  assert.match(src, /RomanceDetailSavePicker/);
  assert.match(src, /writeRomancePlayHandoff/);
  assert.match(src, /openRomanceSavePicker\(['"]load['"]\)/);
  assert.match(src, /openRomanceSavePicker\(['"]new['"]\)/);
});

test('退出前三选一_按通道保存不强制打开存档管理', () => {
  const chrome = read('Romance/src/components/PlayerPlayChrome.tsx');
  assert.match(chrome, /useTripleConfirm/);
  assert.match(chrome, /saveRomanceProgressForExit/);
  assert.match(chrome, /保存并退出/);
  assert.doesNotMatch(chrome, /是否先保存/);
  const shell = read('Romance/src/components/GameShell.tsx');
  assert.doesNotMatch(shell, /返回作品详情/);
  assert.doesNotMatch(shell, /是否先保存/);
});
