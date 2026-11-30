/**
 * 对白姓名栏固定：滚轮只滚正文，发言人姓名不随滚动离开对话框顶。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('NormalModeDisplay_对白姓名栏在滚动区外', () => {
  const tsx = read('src/components/Galgame/NormalModeDisplay.tsx');
  const css = read('src/components/Galgame/NormalModeDisplay.module.css');

  assert.match(tsx, /characterNameBar/);
  assert.match(tsx, /messageScroll/);
  // 功能注释：姓名须在 messageScroll 之外，禁止整块 characterMessage 一起滚
  const dialogueBlock = tsx.match(
    /type === 'dialogue'[\s\S]*?characterMessage[\s\S]*?messageScroll[\s\S]*?characterText/,
  )?.[0] || '';
  assert.match(dialogueBlock, /characterNameBar/);
  assert.match(dialogueBlock, /characterName/);
  const nameIdx = dialogueBlock.indexOf('characterNameBar');
  const scrollIdx = dialogueBlock.indexOf('messageScroll');
  assert.ok(nameIdx >= 0 && scrollIdx > nameIdx, '姓名栏须排在正文滚动区之前');

  const container = css.match(/\.messageContainer\s*\{[^}]*\}/)?.[0] || '';
  assert.match(container, /overflow:\s*hidden/);
  assert.doesNotMatch(container, /overflow-y:\s*auto/);
  assert.match(container, /min-height:\s*0/);
  assert.match(container, /max-height:\s*100%/);

  const scroll = css.match(/\.messageScroll\s*\{[^}]*\}/)?.[0] || '';
  assert.match(scroll, /overflow-y:\s*auto/);
  assert.match(scroll, /min-height:\s*0/);

  const nameBar = css.match(/\.characterNameBar\s*\{[^}]*\}/)?.[0] || '';
  assert.match(nameBar, /flex:\s*0\s+0\s+auto|flex-shrink:\s*0/);

  assert.match(tsx, /data-testid=\"speaker-name\"/);
  assert.match(tsx, /data-testid=\"body-scroll\"/);
  assert.match(tsx, /forwardWheelToBody/);

  const pageCss = read('src/page/Galgame.module.css');
  const wrapperKids = pageCss.match(/\.gameContentWrapper>\*\s*\{[^}]*\}/)?.[0] || '';
  assert.match(wrapperKids, /min-height:\s*0/, '底栏子项须可收缩，否则长文裁切姓名');
});
