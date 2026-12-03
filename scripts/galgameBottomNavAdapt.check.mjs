/**
 * 回归：Galgame 底栏菱形导航须随屏宽均分自适应，安全区叠加留白。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('Galgame_底栏应均分自适应且安全区叠加', () => {
  const css = read('src/page/Galgame.module.css');
  const block = css.slice(css.indexOf('.buttonContainer {'));
  const end = block.indexOf('\n.buttonContainer::-webkit-scrollbar');
  const nav = end > 0 ? block.slice(0, end) : block.slice(0, 1200);

  assert.match(nav, /--nav-slot:\s*clamp\(/);
  assert.match(nav, /--nav-diamond:\s*clamp\(/);
  assert.match(nav, /justify-content:\s*space-evenly/);
  assert.match(nav, /padding:\s*[^;]*calc\([^;]*safe-area-inset-bottom/);
  assert.doesNotMatch(nav, /justify-content:\s*flex-start/);
  assert.doesNotMatch(nav, /padding(?:-bottom)?:\s*[^;]*\bmax\([^;]*safe-area-inset-bottom/);
  assert.doesNotMatch(nav, /overflow-x:\s*auto/);

  assert.match(css, /\.buttonSlot\s*\{[\s\S]*?flex:\s*1\s+1\s+0/);
  assert.match(css, /\.buttonItem\s*\{[\s\S]*?width:\s*var\(--nav-diamond\)/);
  const item = css.slice(css.indexOf('.buttonItem {'));
  const itemBlock = item.slice(0, item.indexOf('.buttonItem:active'));
  assert.doesNotMatch(itemBlock, /--color-on-media/);
});

test('NormalModeDisplay_正文与下一页按钮须给底栏加安全区留位', () => {
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');
  // 功能注释：按钮只抬安全区；整段 nav-clearance 叠加上抬会在短文右侧留大空档
  assert.match(css, /\.nextButtonContainer\s*\{[\s\S]*?bottom:\s*calc\(\s*0\.35rem\s*\+\s*env\(safe-area-inset-bottom/);
  assert.match(read('src/page/Galgame.module.css'), /--play-nav-clearance:\s*calc\([^;]*safe-area-inset-bottom/);
});

test('NormalModeDisplay_侧栏图标须上下排列并右移5px', () => {
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');
  const message = css.match(/\.messageContainer\s*\{[^}]+\}/s)?.[0] || '';
  const btns = css.match(/\.nextButtonContainer\s*\{[^}]+\}/s)?.[0] || '';
  // 上下排列；图标右移 5px；右侧只留图标列宽
  assert.match(message, /padding-right:\s*2\.5rem/);
  assert.match(btns, /flex-direction:\s*column/);
  assert.match(btns, /right:\s*calc\(\s*1\.125rem\s*-\s*5px\s*\)/);
  assert.doesNotMatch(btns, /flex-direction:\s*row/);
});

test('Galgame_顶栏导出须右移10px', () => {
  const css = read('src/page/Galgame.module.css');
  const exportBtn = css.match(/\.topExportButton\s*\{[^}]+\}/s)?.[0] || '';
  assert.match(exportBtn, /left:\s*10px/);
  assert.match(exportBtn, /position:\s*relative/);
});