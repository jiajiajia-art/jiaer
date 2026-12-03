/**
 * 回归：人物笺去掉资料/情感空页签；场景底缘柔化渐隐。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('CharactersPanel_人物笺不挂资料情感空页签', () => {
  const src = read('src/components/Galgame/panels/CharactersPanel.tsx');
  assert.doesNotMatch(src, /profileTabs/);
  assert.doesNotMatch(src, /profileTabActive/);
  assert.match(src, /avatarPreviewIntro/);
});

test('PlayPanelShell_人物笺立绘高度自适应', () => {
  const css = read('src/components/Galgame/panels/PlayPanelShell.module.css');
  assert.doesNotMatch(css, /\.profileTabs\s*\{/);
  assert.match(css, /height:\s*clamp\(/);
  assert.match(css, /max-height:\s*min\(88dvh/);
});

test('Galgame_对白底栏不得铺半透明黑栏', () => {
  const css = read('src/page/Galgame.module.css');
  // 功能注释：padding-top 保留抬升，但勿过大叠出短文空档；底栏背景须透明
  const block = css.match(/\.gameContentWrapper\s*\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(css, /\.gameContentWrapper\s*\{[\s\S]*?padding-top:\s*2\.75rem/);
  assert.match(block, /background:\s*transparent/);
  assert.doesNotMatch(block, /linear-gradient\(to top/);
  assert.doesNotMatch(css, /data-play-skin='paper'[\s\S]*?\.gameContentWrapper\s*\{[^}]*linear-gradient/);
});

test('Galgame_对话框高度须随内容收缩并设上限', () => {
  const css = read('src/page/Galgame.module.css');
  const block = css.match(/\.gameContentWrapper\s*\{[\s\S]*?\n\}/)?.[0] || '';
  // 功能注释：短文 height:auto 收掉红框大空档；max-height 保长文可滚
  assert.match(block, /height:\s*auto/);
  assert.match(block, /min-height:\s*calc\(min\(26dvh,\s*11\.5rem\)/);
  assert.match(block, /max-height:\s*calc\(min\(48dvh,\s*22rem\)/);
  assert.doesNotMatch(block, /(?:^|[^\w-])height:\s*calc\(min\(48dvh/m);
});

test('NormalMode_人名牌须有可读底与阴影', () => {
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');
  assert.match(css, /\.characterName\s*\{[\s\S]*?--play-name-chip-bg/);
  assert.match(css, /\.characterName\s*\{[\s\S]*?--play-name-shadow/);
  assert.match(css, /\.characterName\s*\{[\s\S]*?font-weight:\s*700/);
});

test('MusicPlayer_进局不自动播放', () => {
  const src = read('src/hooks/mapGalgame/useMusicPlayer.ts');
  assert.match(src, /进入游戏不自动播放/);
  assert.match(src, /loadAndPlaySceneMusic\(currentScene,\s*false\)/);
  assert.match(src, /loadAndPlaySceneMusic\(currentScene,\s*isMusicPlayingRef\.current\)/);
  assert.doesNotMatch(src, /setIsMusicPlaying\(true\);\s*\n\s*\}, \[gameStarted/);
});