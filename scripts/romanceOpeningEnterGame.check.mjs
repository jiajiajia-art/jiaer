/**
 * 自定义开场「进入游戏」：宿主 CTA + postMessage 进局信号，预览/正式、鼠标/触屏都可离开开场页。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  isOpeningRetryMessage,
  isOpeningStartMessage,
  openingSrcDoc,
} from '../Romance/src/lib/openingPage.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const opening = readFileSync(join(root, 'Romance/src/components/Opening.tsx'), 'utf8');
const shell = readFileSync(join(root, 'Romance/src/components/AuthorPreviewPlayShell.tsx'), 'utf8');

test('进局信号_兼容字符串与对象形态', () => {
  assert.equal(isOpeningStartMessage('start'), true);
  assert.equal(isOpeningStartMessage({ type: 'start' }), true);
  assert.equal(isOpeningStartMessage({ action: 'startGame' }), true);
  assert.equal(isOpeningStartMessage({ cmd: 'enter' }), true);
  assert.equal(isOpeningStartMessage('retry'), false);
  assert.equal(isOpeningStartMessage({ type: 'opening' }), false);
  assert.equal(isOpeningRetryMessage('retry'), true);
  assert.equal(isOpeningRetryMessage({ type: 'retry' }), true);
});

test('桥脚本_startGame同时发字符串与type对象', () => {
  const doc = openingSrcDoc('<html><head></head><body><button onclick="startGame()">进入游戏</button></body></html>');
  assert.match(doc, /postMessage\(kind/);
  assert.match(doc, /postMessage\(\{type:kind\}/);
  assert.match(doc, /window\.startGame\s*=\s*function/);
});

test('Opening_自定义开场有宿主进入游戏条_预览也显示', () => {
  assert.match(opening, /data-opening-enter-bar="1"/);
  assert.match(opening, /data-opening-custom="1"/);
  assert.match(opening, /isOpeningStartMessage/);
  assert.match(opening, /go\("game"\)/);
  // 禁止预览时藏掉唯一进局按钮（旧逻辑 !previewing 才渲染 CTA）
  assert.doesNotMatch(opening, /!previewing && \(/);
  assert.match(opening, /touch-manipulation/);
  // 功能注释：iframe 绝对铺满，避免审核预览 flex 高度塌成黑屏
  assert.match(opening, /absolute inset-0/);
  assert.match(opening, /min-h-\[16rem\]/);
});

test('预览壳_开场不再外层纵向滚动套娃', () => {
  assert.match(shell, /opening-inner/);
  assert.doesNotMatch(shell, /scrollOpening \? "overflow-y-auto/);
});

test('Opening_默认开场预览居中并可纵向滚动', () => {
  assert.match(opening, /preview=\{isAuthorPreview\(\)\}/);
  assert.match(opening, /data-opening-layout/);
  assert.match(opening, /flex flex-col items-center/);
});
