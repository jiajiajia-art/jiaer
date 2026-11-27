/**
 * 地点场景图：编辑器仍收 9:16 / 1080×1920；局内矮横幅 object-cover，正文叠图上；
 * 底部只留输入与行动。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const read = (p) => readFileSync(join(romance, p), 'utf8');

test('scenePortrait_规格与拦截文案', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/scenePortrait.ts')).href);
  assert.equal(mod.SCENE_PORTRAIT_WIDTH, 1080);
  assert.equal(mod.SCENE_PORTRAIT_HEIGHT, 1920);
  assert.equal(mod.SCENE_PORTRAIT_HINT, '图片会自动裁成竖版，方便手机全屏显示');
  assert.equal(mod.SCENE_PORTRAIT_GEN_SIZE, '1080x1920');
  assert.equal(mod.isScenePortraitSize(1080, 1920), true);
  assert.equal(mod.isScenePortraitSize(1920, 1080), false);
  assert.equal(mod.isScenePortraitSize(1080, 1919), false);
  assert.equal(mod.scenePortraitSizeError(800, 600), '图片会自动裁成竖版，方便手机全屏显示');
  assert.equal(mod.scenePortraitSizeError(1080, 1920), null);
});

test('ImagePicker与地点编辑器启用scenePortrait裁切与生图', () => {
  const picker = read('components/ImagePicker.tsx');
  assert.match(picker, /scenePortrait/);
  assert.match(picker, /saveWorkImage\(f, scenePortrait/);
  assert.match(picker, /SCENE_PORTRAIT_HINT/);
  assert.match(picker, /生图/);
  const rooms = read('components/ModRoomTreeEditor.tsx');
  assert.match(rooms, /scenePortrait/);
  // 功能注释：界面白话说明；规格仍在注释里保留 9:16 / 1080×1920
  assert.match(rooms, /1080×1920/);
  assert.match(rooms, /9:16/);
  assert.match(rooms, /竖版/);
  assert.match(rooms, /aiGen/);
  assert.match(rooms, /buildLocationScenePrompt/);
  assert.doesNotMatch(rooms, /方向出口/);
  const map = read('components/MapSpotExtras.tsx');
  assert.match(map, /scenePortrait:\s*true/);
  assert.match(map, /SCENE_PORTRAIT_HINT/);
});

test('LocationHero_矮横幅铺满_不用contain', () => {
  const home = read('components/HomeTab.tsx');
  const start = home.indexOf('function LocationHero(');
  const end = home.indexOf('/* 世界 Tab', start);
  assert.ok(start >= 0 && end > start, '找不到 LocationHero');
  const hero = home.slice(start, end);
  assert.match(hero, /aspect-\[16\/10\]/);
  assert.doesNotMatch(hero, /aspect-\[9\/16\]/);
  assert.match(hero, /object-cover/);
  assert.doesNotMatch(hero, /object-contain/);
  assert.match(hero, /外出/);
  assert.match(hero, /data-tour="spots"/);
  assert.match(hero, /data-tour="scene-prose"/);
  assert.match(hero, /data-scene-layout="fill"/);
  assert.match(hero, /data-scene-layout="banner"/);
});

test('HomeTab_正文在场景区_输入可进内容卡_无逐句对话框', () => {
  const home = read('components/HomeTab.tsx');
  assert.match(home, /data-tour="scene-prose"/);
  // 功能注释：正文只渲染当前场景的回合（换地点后不堆旧场景）
  assert.match(home, /turnsInCurrentScene\(game\.story, room\)/);
  assert.doesNotMatch(home, /function GalPlayer/);
  assert.doesNotMatch(home, /paceActive/);
  assert.doesNotMatch(home, /novelProse/);
  assert.match(home, /写下你的行动，或说一句台词/);
  // 底部只留输入与行动选项；小说模式是场景铺满 + 内容卡
  assert.match(home, /底部只留输入与行动选项/);
  assert.match(home, /场景铺满 \+ 内容卡|正文仍直接叠图/);
  assert.match(home, /playPrefs\.mode === "novel"/);
  assert.match(home, /isAuthorPreview\(\)/);
  assert.match(home, /fill=\{novelFill\}/);
  assert.match(home, /novelCard=\{isNovel\}/);
});
