/**
 * 回归：Galgame 整体自适应——安全区叠加、顶栏防撞、窄屏 clamp；玩法面板为居中弹窗。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Galgame_顶栏与任务追踪须叠安全区', () => {
  const css = read('src/page/Galgame.module.css');
  const top = css.slice(css.indexOf('.topBar {'), css.indexOf('.topBarLeft {'));
  assert.match(top, /safe-area-inset-top/);
  assert.match(css, /\.questTracker\s*\{[\s\S]*?top:\s*calc\(4\.25rem\s*\+\s*env\(safe-area-inset-top/);
  assert.match(css, /\.timeoutCard\s*\{[\s\S]*?width:\s*min\(20rem/);
  assert.match(css, /\.topHeader\s*\{[\s\S]*?max-width:\s*min\(/);
  // 功能注释：地点胶囊须裁切溢出，并为左右双菱形预留足够 gutter，避免与导出贴死
  assert.match(css, /\.topHeader\s*\{[\s\S]*?overflow:\s*hidden/);
  assert.match(css, /\.topHeader\s*\{[\s\S]*?max-width:\s*min\([^)]*100vw\s*-\s*14rem/);
  assert.match(css, /\.topBar\s*>\s*\.topHeader\s*\{[\s\S]*?translateX\(calc\(-50%\s*-\s*0\.9rem\)\)/);
  assert.match(css, /\.topBarRight\s*\{[\s\S]*?gap:\s*clamp\(1\.15rem/);
});

test('PlayPanelShell_应为居中弹窗且安全区在蒙层', () => {
  const css = read('src/components/Galgame/panels/PlayPanelShell.module.css');
  const overlay = css.slice(css.indexOf('.overlay {'), css.indexOf('@keyframes playPanelFadeIn'));
  assert.match(overlay, /align-items:\s*center/);
  assert.match(overlay, /safe-area-inset-top/);
  assert.match(overlay, /safe-area-inset-bottom/);
  assert.match(overlay, /color-mix\(in srgb, var\(--color-shadow\)/);
  assert.doesNotMatch(overlay, /background:\s*var\(--color-bg\)/);

  const panel = css.slice(css.indexOf('.panel {'), css.indexOf('.panelStableHeight {'));
  assert.match(panel, /width:\s*min\(24rem/);
  assert.match(panel, /max-height:\s*100%/);
  assert.match(panel, /border-radius:\s*1rem/);
  assert.match(panel, /height:\s*auto/);
  assert.doesNotMatch(panel, /(?<!max-)height:\s*100%/);

  assert.match(css, /\.panelStableHeight\s*\{[\s\S]*?height:\s*min\(78dvh,\s*32rem\)/);
  assert.match(css, /\.bodyStableHeight\s*\{[\s\S]*?overflow:\s*hidden/);
  assert.match(css, /\.charAside\s*\{[\s\S]*?width:\s*clamp\(/);
  assert.match(css, /\.avatarPreviewDock\s*\{[\s\S]*?safe-area-inset-bottom/);
  assert.match(css, /@media \(max-width:\s*360px\)[\s\S]*\.detailHero/);
});

test('CharactersPanel_私聊须锁壳高', () => {
  const src = read('src/components/Galgame/panels/CharactersPanel.tsx');
  assert.match(src, /stableHeight=\{mode === 'chat'\}/);
});

test('PrivateChat_输入区须轻量融入面板', () => {
  const css = read('src/components/Galgame/panels/PrivateChatPanel.module.css');
  assert.match(css, /\.send\s*\{[\s\S]*?color:\s*var\(--color-on-primary/);
  assert.match(css, /\.composer\s*\{[\s\S]*?background:\s*transparent/);
  assert.match(css, /\.input\s*\{[\s\S]*?background:\s*color-mix\(in srgb, var\(--color-text\) 4%/);
});

test('SystemsPanel_总览列表随弹窗收缩', () => {
  const css = read('src/components/Galgame/panels/SystemsPanel.module.css');
  assert.match(css, /\.overviewList\s*\{[\s\S]*?flex:\s*0\s+0\s+auto/);
  assert.match(css, /\.overviewIcon\s*\{[\s\S]*?clamp\(/);
});

test('Galgame_对白层与底栏须叠安全区', () => {
  const css = read('src/page/Galgame.module.css');
  assert.match(css, /\.gameContentWrapper\s*\{[\s\S]*?--play-nav-clearance:\s*calc\([^;]*safe-area-inset-bottom/);
  assert.match(css, /\.buttonContainer\s*\{[\s\S]*?safe-area-inset-bottom/);
});

test('Composer_与档案表单底栏安全区叠加', () => {
  const text = read('src/components/Galgame/TextModeDisplay.module.css');
  const chat = read('src/components/Galgame/panels/PrivateChatPanel.module.css');
  const form = read('src/components/Galgame/panels/CharacterProfileForm.module.css');
  assert.match(text, /padding-bottom:\s*calc\(0\.625rem\s*\+\s*env\(safe-area-inset-bottom/);
  assert.doesNotMatch(text, /padding-bottom:\s*max\([^)]*safe-area-inset-bottom/);
  assert.match(chat, /\.composer\s*\{[\s\S]*?safe-area-inset-bottom/);
  assert.match(form, /\.actions\s*\{[\s\S]*?calc\(0\.75rem\s*\+\s*env\(safe-area-inset-bottom/);
});