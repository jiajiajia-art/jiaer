/**
 * 菜单：支票与账单按玩法显隐；局内已取消暗色模式入口；玩法引导位于游戏设置。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const shell = readFileSync(join(romance, 'components/GameShell.tsx'), 'utf8');
const glyphs = readFileSync(join(romance, 'lib/iconGlyphs.tsx'), 'utf8');
const finance = readFileSync(join(romance, 'components/Finance.tsx'), 'utf8');

test('菜单_支票与账单按玩法显隐', () => {
  assert.match(shell, /label="支票与账单"/);
  assert.doesNotMatch(shell, /label="玩法 Mod"/);
  assert.match(shell, /game\.sim\.checks\?\.length \?\? 0\) > 0 \|\| game\.sim\.lastBill/);
  assert.doesNotMatch(shell, /label="财务 ·/);
  assert.doesNotMatch(shell, /财务 · 支票账单/);
});

test('菜单与游戏设置_不再提供暗色模式', () => {
  // 功能注释：局内外观固定浅色四套皮肤，SETTINGS 与游戏设置都不再挂暗色入口
  const settingsBlock = shell.slice(shell.indexOf('SETTINGS'), shell.indexOf('SETTINGS') + 1200);
  assert.doesNotMatch(settingsBlock, /label="暗色模式"/);
  assert.doesNotMatch(shell, /data-dark-toggle=/);
  assert.doesNotMatch(shell, /toggleDarkMode/);
  assert.doesNotMatch(shell, /DARK MODE/);
  assert.match(shell, /hint="界面外观 · 剧情阅读 · 游玩体验"/);
});

test('图标库_同步支票与账单名称', () => {
  assert.match(glyphs, /"支票与账单"/);
  assert.doesNotMatch(glyphs, /财务 · 支票账单/);
  assert.doesNotMatch(glyphs, /"暗色模式"/);
});

test('财务弹窗标题与菜单一致', () => {
  assert.match(finance, /title="支票与账单"/);
});

test('玩法引导位于设置面板底部', () => {
  assert.match(shell, /onGuide && \(\s*<MenuRow[^>]+label="玩法引导"[^>]+onClick=\{onGuide\}[^>]*\/>\s*\)\}\s*<\/div>/);
  assert.equal(shell.match(/label="玩法引导"/g)?.length, 1);
});

test('shouldShowPlayModMenuEntry_主路径与双关', async () => {
  const mod = await import(pathToFileURL(join(romance, 'mods/playModCatalog.ts')).href);
  assert.equal(mod.shouldShowPlayModMenuEntry(true, false), true);
  assert.equal(mod.shouldShowPlayModMenuEntry(false, true), true);
  assert.equal(mod.shouldShowPlayModMenuEntry(true, true), true);
  assert.equal(mod.shouldShowPlayModMenuEntry(false, false), false);
});
