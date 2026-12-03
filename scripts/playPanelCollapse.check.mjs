/**
 * 底栏收起：生成中 / 选项步不得收成 0，否则点选项后长时间空白。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { shouldCollapsePlayPanel } from '../src/lib/galgame/playPanelCollapse.ts';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('shouldCollapsePlayPanel_无内容时收起', () => {
  assert.equal(shouldCollapsePlayPanel({}), true);
  assert.equal(shouldCollapsePlayPanel({ messageType: 'narration', messageText: '' }), true);
  assert.equal(shouldCollapsePlayPanel({ messageType: 'narration', messageText: '   ' }), true);
});

test('shouldCollapsePlayPanel_有对白或选项时展开', () => {
  assert.equal(shouldCollapsePlayPanel({ messageType: 'dialogue', messageText: '你好。' }), false);
  assert.equal(shouldCollapsePlayPanel({ messageType: 'choice' }), false);
});

test('shouldCollapsePlayPanel_生成中即使无消息也不得收起', () => {
  assert.equal(shouldCollapsePlayPanel({ waiting: true }), false);
  assert.equal(shouldCollapsePlayPanel({ loading: true }), false);
  assert.equal(shouldCollapsePlayPanel({
    waiting: true,
    messageType: 'choice',
    messageText: '',
  }), false);
});

test('shouldCollapsePlayPanel_场景居中加载时可在无liveStep等待时收起', () => {
  assert.equal(shouldCollapsePlayPanel({
    waiting: true,
    allowCollapseForSceneLoading: true,
  }), true);
  assert.equal(shouldCollapsePlayPanel({
    waiting: true,
    hasLiveStep: true,
    allowCollapseForSceneLoading: true,
  }), false);
});

test('shouldCollapsePlayPanel_文本模式与历史不收起', () => {
  assert.equal(shouldCollapsePlayPanel({ isTextMode: true }), false);
  assert.equal(shouldCollapsePlayPanel({ showHistory: true }), false);
});

test('Galgame_须接入shouldCollapsePlayPanel', () => {
  const page = read('src/page/Galgame.tsx');
  assert.match(page, /shouldCollapsePlayPanel/);
  assert.match(page, /playPanelCollapse/);
});

test('NormalModeDisplay_点选项后无正文须展示waiting loader', () => {
  const src = read('src/components/Galgame/NormalModeDisplay.tsx');
  assert.match(src, /showWaitingLoader/);
  assert.match(src, /play-waiting-loader/);
  assert.match(src, /isGenerating && !hasVisibleDialogueBody/);
});
