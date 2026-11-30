/**
 * 创建世界编辑器：移动端步骤 Tab 完整名称 + 横向滑动 + 当前项滚入可视区。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const read = (p) => readFileSync(join(romance, p), 'utf8');

test('computeActiveTabScrollLeft_居中夹紧', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/modEditorStepsScroll.ts')).href);
  // 容器宽 200，内容 500，tab 在 300~380 → 居中目标约 240，夹到 max=300
  assert.equal(mod.computeActiveTabScrollLeft(0, 200, 500, 300, 80), 240);
  // 首个 tab：居中为负 → 0
  assert.equal(mod.computeActiveTabScrollLeft(0, 200, 500, 0, 80), 0);
  // 内容不溢出 → 0
  assert.equal(mod.computeActiveTabScrollLeft(0, 400, 300, 10, 80), 0);
  // 末尾 tab 夹到 max
  assert.equal(mod.computeActiveTabScrollLeft(0, 200, 500, 450, 80), 300);
});

test('scrollActiveTabIntoContainer_只改容器scrollLeft', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/modEditorStepsScroll.ts')).href);
  let scrolled = null;
  const container = {
    scrollLeft: 0,
    clientWidth: 200,
    scrollWidth: 500,
    getBoundingClientRect: () => ({ left: 0, right: 200, width: 200 }),
    scrollTo(opts) {
      scrolled = opts;
      this.scrollLeft = opts.left;
    },
  };
  const tab = {
    getBoundingClientRect: () => ({ left: 300, right: 380, width: 80 }),
  };
  mod.scrollActiveTabIntoContainer(tab, container, 'auto');
  assert.ok(scrolled);
  assert.equal(scrolled.left, 240);
  assert.equal(scrolled.behavior, 'auto');
});

test('ModEditorPanel_移动端Tab不压缩可横滑并自动滚入', () => {
  const panel = read('components/ModEditorPanel.tsx');
  assert.match(panel, /scrollActiveTabIntoContainer/);
  assert.match(panel, /tabsListRef/);
  assert.match(panel, /data-mod-editor-steps-tabs/);
  assert.match(panel, /overscroll-x-contain/);
  assert.match(panel, /touch-pan-x/);
  assert.match(panel, /flex-nowrap/);
  assert.match(panel, /shrink-0/);
  assert.match(panel, /whitespace-nowrap/);
  assert.match(panel, /sm:flex-1/);
  assert.match(panel, /sm:truncate/);
  // 功能注释：窄屏禁止再靠 flex-1+truncate 把名称压成省略号（PC 仍可用 sm:truncate）
  assert.doesNotMatch(panel, /className=\{`relative flex min-w-0 flex-1 items-center/);
});

test('index_css_窄屏Tab禁止压缩', () => {
  const css = read('index.css');
  assert.match(css, /mod-editor-tabs/);
  assert.match(css, /overscroll-behavior-x:\s*contain/);
  assert.match(css, /min-width:\s*max-content/);
  assert.match(css, /touch-action:\s*pan-x/);
});
