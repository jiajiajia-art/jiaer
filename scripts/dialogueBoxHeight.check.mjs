/**
 * 对白底栏高度：短文收缩避免大块空档，长文仍有约半屏上限可滚。
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('gameContentWrapper_对白区须随内容收缩并设半屏上限', () => {
  const css = read('src/page/Galgame.module.css');
  const block = css.match(/\.gameContentWrapper\s*\{[^}]+\}/s)?.[0] || '';
  assert.match(block, /height:\s*auto/);
  assert.match(block, /min\(26dvh,\s*11\.5rem\)/);
  assert.match(block, /min\(48dvh,\s*22rem\)/);
  // 功能注释：禁止再锁死半屏固定高，短文会在右侧/下方留出红框大空档
  assert.doesNotMatch(block, /(?:^|[^\w-])height:\s*calc\(min\(48dvh/m);
  assert.doesNotMatch(block, /min\(58dvh,\s*28rem\)/);
  assert.doesNotMatch(block, /min\(40dvh,\s*17\.5rem\)/);
});

test('messageContainer_窄屏须留侧栏图标底垫且正文垫空不过大', () => {
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');
  const container = css.match(/\.messageContainer\s*\{[^}]+\}/s)?.[0] || '';
  assert.match(container, /height:\s*auto/);
  assert.match(container, /padding-bottom:\s*4\.35rem/);
  assert.match(css, /max-height:\s*min\(48dvh,\s*22rem\)/);
  assert.match(css.match(/\.characterText\s*\{[^}]+\}/s)?.[0] || '', /padding-bottom:\s*1\.1rem/);
  assert.match(css.match(/\.narrationMessage\s*\{[^}]+\}/s)?.[0] || '', /padding-bottom:\s*1\.1rem/);
  assert.match(css.match(/\.characterName\s*\{[^}]+\}/s)?.[0] || '', /line-height:\s*1\.45/);
});

test('NormalModeDisplay_正文变化须跟滚到底', () => {
  const tsx = read('src/components/Galgame/NormalModeDisplay.tsx');
  assert.match(tsx, /scrollTop = el\.scrollHeight/);
  assert.match(tsx, /finalDisplayText/);
  // 功能注释：不得再限定「仅打字中才跟滚」，收尾帧会漏滚裁末行
  assert.doesNotMatch(tsx, /if\s*\(\s*!\(finalIsTyping\s*\|\|\s*forceShowFullText\)\s*\)\s*return/);
});

test('nextButtonContainer_不得叠加上抬整段navClearance', () => {
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');
  const btns = css.match(/\.nextButtonContainer\s*\{[^}]+\}/s)?.[0] || '';
  assert.match(btns, /bottom:\s*calc\(\s*0\.35rem\s*\+\s*env\(safe-area-inset-bottom/);
  assert.doesNotMatch(btns, /bottom:\s*calc\(\s*var\(--play-nav-clearance/);
});
