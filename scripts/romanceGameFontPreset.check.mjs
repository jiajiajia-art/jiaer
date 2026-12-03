/**
 * 游戏字体预设：点选后正文/对话/界面跟套；自定义区不再提供粘贴直链。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('withFontPreset_点选预设时清掉自定义字体文件', async () => {
  const mod = await import(pathToFileURL(join(root, 'Romance/src/lib/gameFonts.ts')).href);
  const base = {
    mode: 'auto',
    accent: 'plum',
    font: 'song',
    free: { on: true, font: { name: '我的字', url: 'data:font/woff2;base64,xx' }, colors: { jade: '#123' } },
  };
  const next = mod.withFontPreset(base, 'hei');
  assert.equal(next.font, 'hei');
  assert.equal(next.free?.font, undefined);
  // 功能注释：其它自由美化项须保留
  assert.equal(next.free?.colors?.jade, '#123');
});

test('withFontPreset_无自定义字体时只改 font id', async () => {
  const mod = await import(pathToFileURL(join(root, 'Romance/src/lib/gameFonts.ts')).href);
  const next = mod.withFontPreset({ mode: 'light', accent: 'jade', font: 'song' }, 'round');
  assert.equal(next.font, 'round');
  assert.equal(next.free, undefined);
});

test('ensureGameFontsLoaded_注入本地字体 stylesheet', async () => {
  const mod = await import(pathToFileURL(join(root, 'Romance/src/lib/gameFonts.ts')).href);
  assert.equal(mod.resolveGameFontsStylesheetHref('/funloom/'), '/funloom/fonts/game/fonts.css');
  assert.equal(mod.resolveGameFontsStylesheetHref('/'), '/fonts/game/fonts.css');
  assert.match(mod.GAME_FONTS_STYLESHEET, /fonts\/game\/fonts\.css$/);
  assert.doesNotMatch(mod.GAME_FONTS_STYLESHEET, /https?:\/\//);
  const src = read('Romance/src/lib/gameFonts.ts');
  assert.match(src, /resolveGameFontsStylesheetHref/);
  // 功能注释：只拦真实 URL，注释里写域名不算
  assert.doesNotMatch(src, /https?:\/\/fonts\./);
});

test('App_应用主题时加载预设字体并挂 font class', () => {
  const app = read('Romance/src/App.tsx');
  assert.match(app, /ensureGameFontsLoaded/);
  assert.match(app, /font-\$\{look\.font \?\? "song"\}/);
  // 功能注释：进 Romance 即拉字库，避免进局首屏回落系统黑
  assert.match(app, /useEffect\(\(\) => \{ ensureGameFontsLoaded\(\); \}, \[\]\)/);
});

test('defaultTheme_进局默认霞鹜文楷', () => {
  const store = read('Romance/src/lib/store.ts');
  assert.match(store, /font:\s*"song"/);
  assert.match(store, /normalizeThemeFont/);
  const skins = read('Romance/src/lib/skins.ts');
  assert.match(skins, /id:\s*"song",\s*label:\s*"霞鹜文楷"/);
  const ctx = read('Romance/src/store/GameContext.tsx');
  assert.match(ctx, /withFontPreset\(\{ \.\.\.themeRef\.current, orient: "portrait", orientLock: false \}, "song"\)/);
  assert.match(skins, /剥离 font/);
});

test('GameShell_点选预设走 withFontPreset', () => {
  const shell = read('Romance/src/components/GameShell.tsx');
  assert.match(shell, /withFontPreset\(theme, ft\.id\)/);
  assert.doesNotMatch(shell, /setTheme\(\{ \.\.\.theme, font: ft\.id/);
});

test('CSS_每套预设同时改 serif 与 sans_对话跟套', () => {
  const css = read('Romance/src/index.css');
  // 功能注释：毛笔/草书也曾只改 serif，界面仍走系统黑体——须两侧同套
  for (const id of ['song', 'songti', 'hei', 'elegant']) {
    const re = new RegExp(
      String.raw`html\[data-romance\]\.font-${id}\s*\{[^}]*--font-serif:[^;]+;[^}]*--font-sans:[^;]+;`,
    );
    assert.match(css, re, `font-${id} 须同时声明 --font-serif 与 --font-sans`);
  }
  assert.match(css, /html\[data-romance\]\.font-song[\s\S]*?--font-sans:\s*'LXGW WenKai'/);
  assert.match(css, /html\[data-romance\]\.font-songti[\s\S]*?--font-sans:\s*'Noto Serif SC'/);
  assert.match(css, /html\[data-romance\]\.font-hei[\s\S]*?--font-sans:\s*'ZCOOL KuaiLe'/);
  assert.match(css, /html\[data-romance\]\.font-elegant[\s\S]*?--font-sans:\s*'Zhuque Fangsong'/);
  assert.match(css, /\.dlg-bubble[\s\S]*?font-family:\s*var\(--font-serif\)/);
});

test('剧情字体设置只提供预设，小说正文使用剧情字体', () => {
  const panel = read('Romance/src/components/FreeStylePanel.tsx');
  const shell = read('Romance/src/components/GameShell.tsx');
  const css = read('Romance/src/index.css');
  assert.doesNotMatch(panel, /上传字体文件/);
  assert.doesNotMatch(shell, /自定义字体文件/);
  assert.doesNotMatch(css, /\.novel-read-card \.story-prose[^{}]*\{[^{}]*font-family:\s*var\(--font-ui\)/);
});

test('剧情字体预设仅 4 款常用可商用', () => {
  // 功能注释：skins.ts 会 import jpg 预览图，Node 直导会炸；改为读源码断言 id 顺序
  const skins = read('Romance/src/lib/skins.ts');
  const ids = [...skins.matchAll(/\{\s*id:\s*"(song|songti|hei|elegant)"/g)].map((m) => m[1]);
  assert.deepEqual(ids, ['song', 'songti', 'hei', 'elegant']);
  assert.match(skins, /霞鹜文楷/);
  assert.match(skins, /典雅宋体/);
  assert.match(skins, /圆润趣味/);
  assert.match(skins, /朱雀仿宋/);
  const shell = read('Romance/src/components/GameShell.tsx');
  assert.match(shell, /预设 4 款/);
  assert.doesNotMatch(shell, /预设 8 款/);
});
