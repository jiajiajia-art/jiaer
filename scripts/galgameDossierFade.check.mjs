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

test('Galgame_场景底缘须柔化渐隐', () => {
  const css = read('src/page/Galgame.module.css');
  assert.match(css, /\.gameContentWrapper\s*\{[\s\S]*?padding-top:\s*4\.25rem/);
  assert.match(css, /data-play-skin='paper'[\s\S]*?rgba\(\s*230,\s*216,\s*193,\s*0\s*\)/);
  assert.doesNotMatch(css, /rgba\(230,216,193,\.2\)\s*100%/);
});

test('Galgame_对话框高度须固定避免跳动', () => {
  const css = read('src/page/Galgame.module.css');
  const block = css.match(/\.gameContentWrapper\s*\{[\s\S]*?\n\}/)?.[0] || '';
  assert.match(block, /height:\s*calc\(min\(40dvh,\s*17\.5rem\)/);
  assert.match(block, /min-height:\s*calc\(min\(40dvh,\s*17\.5rem\)/);
  assert.doesNotMatch(block, /height:\s*auto/);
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