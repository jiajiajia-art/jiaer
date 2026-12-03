/**
 * 进游戏不再显示封面开始菜单（标题 + 开始/继续/配置 AI）；默认建角，完成后进开幕。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (p) => readFileSync(join(root, 'Romance/src', p), 'utf8');

test('GameContext_默认屏为create_go_cover改走create', () => {
  const ctx = src('store/GameContext.tsx');
  assert.match(ctx, /useState<Screen>\("create"\)/);
  assert.match(ctx, /s === "cover" \? "create" : s/);
  assert.match(ctx, /setScreen\("create"\)/);
  assert.doesNotMatch(ctx, /setScreen\("cover"\)/);
});

test('App_PlayScreens不再挂载Cover开始菜单', () => {
  const app = src('App.tsx');
  assert.doesNotMatch(app, /import Cover from/);
  assert.doesNotMatch(app, /return <Cover/);
  assert.match(app, /screen === "create" \|\| screen === "cover"/);
  assert.match(app, /封面开始菜单/);
  assert.match(app, /回到建角/);
  assert.doesNotMatch(app, /回到封面/);
  // 功能注释：正式游玩顶栏挂在 PlayScreens，建角/开幕/局内共用，避免建角漏顶栏
  assert.match(app, /import PlayerPlayChrome/);
  assert.match(app, /returnHref \? <PlayerPlayChrome returnHref=\{returnHref\} \/>/);
});

test('CharacterCreate_禁止返回封面文案_作者预览可退出_正式游玩消费详情handoff', () => {
  const create = src('components/CharacterCreate.tsx');
  assert.doesNotMatch(create, /返回封面/);
  assert.match(create, /requestAuthorPreviewEnd/);
  assert.match(create, /退出预览/);
  // 功能注释：正式进局存档在详情页选完；此处消费 handoff，兜底仍可用 ContinueSavePicker
  assert.doesNotMatch(create, /PlayEntryChoice/);
  assert.match(create, /takeRomancePlayHandoff/);
  assert.match(create, /ContinueSavePicker/);
});

test('Ending_再来一局进建角不进封面', () => {
  const ending = src('components/Ending.tsx');
  assert.match(ending, /go\("create"\)/);
  assert.match(ending, /再来一局/);
  assert.doesNotMatch(ending, /返回封面/);
});
