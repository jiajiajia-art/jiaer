/**
 * 人脉编辑 / 资料页不渲染「TA 的立绘」整块；已上传 portrait 仍可由对话立绘模式消费。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../Romance/src/components');
const npcTab = readFileSync(join(root, 'NpcTab.tsx'), 'utf8');
const fixed = readFileSync(join(root, 'FixedPersonPanel.tsx'), 'utf8');
const upload = readFileSync(join(root, 'PortraitUpload.tsx'), 'utf8');
const ending = readFileSync(join(root, 'Ending.tsx'), 'utf8');

test('人物资料页_不出现专属立绘模块', () => {
  assert.doesNotMatch(npcTab, /专属立绘/);
  assert.doesNotMatch(npcTab, /PortraitUpload/);
  assert.doesNotMatch(npcTab, /setNpcPortrait/);
  assert.doesNotMatch(npcTab, /还没有立绘/);
  assert.doesNotMatch(npcTab, /title="个人能力"/);
});

test('人脉编辑人物弹窗_隐藏TA的立绘区域', () => {
  // 功能注释：编辑入口整块隐藏（标题/提示/预览/上传更换移除），下方字段自然上移
  assert.doesNotMatch(fixed, /TA 的立绘/);
  assert.doesNotMatch(fixed, /立绘模式下说话时显示/);
  assert.doesNotMatch(fixed, /PortraitUpload/);
  assert.doesNotMatch(fixed, /setNpcPortrait/);
  assert.doesNotMatch(fixed, /已设置立绘|还没有立绘/);
  assert.match(fixed, /TA 的性别/);
  assert.match(fixed, /不再提供立绘上传\/更换\/移除入口/);
});

test('对话立绘模式_仍可消费已上传portrait', () => {
  // 功能注释：只藏编辑入口，不剥对话消费；PortraitUpload 组件文件可保留
  assert.match(upload, /还没有立绘/);
  assert.match(upload, /上传立绘/);
  assert.match(ending, /npc\?\.portrait/);
  assert.match(ending, /portrait:\s*npc\?\.portrait/);
});
