import test from 'node:test';
import assert from 'node:assert/strict';
import { dropStatLeaks, setStatLeakLabels, stripProseNoise } from '../Romance/src/lib/stepParse.ts';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const ai = readFileSync(join(root, 'Romance/src/lib/ai.ts'), 'utf8');
const shell = readFileSync(join(root, 'Romance/src/components/GameShell.tsx'), 'utf8');

test('正文剥离_康健数值不进台词', () => {
  setStatLeakLabels(['康健', '体面']);
  const raw = '「去年康健 94……哦不，奴婢是说——世子妃您听着，二公子的身体就这一直没好。」';
  const out = dropStatLeaks(raw);
  assert.ok(!/康健\s*94/.test(out));
  assert.match(out, /哦不，奴婢是说/);
  assert.match(out, /身体就这一直没好/);
});

test('正文剥离_带正负号的变化值保留给标签解析', () => {
  setStatLeakLabels(['康健', '压力', '行动点']);
  const raw = '她松了口气，康健 +2，压力-4。行动点 −1 后才推门出去。';
  const out = dropStatLeaks(raw);
  assert.match(out, /康健\s*\+2/);
  assert.match(out, /压力\s*-4/);
  assert.match(out, /行动点/);
  assert.ok(!/康健\s*94/.test(dropStatLeaks('面板上写着康健 94。')));
});

test('StoryTab_解析括号与裸露数值变化', () => {
  const story = readFileSync(join(root, 'Romance/src/components/StoryTab.tsx'), 'utf8');
  assert.match(story, /BARE_DELTA/);
  assert.match(story, /DELTA_GROUP/);
  assert.match(story, /【/);
  assert.match(story, /裸露增量/);
});

test('stripMarkup路径与局内同步属性名', () => {
  assert.match(ai, /setStatLeakLabels\(customLabels\)/);
  assert.match(ai, /dropStatLeaks/);
  assert.match(ai, /禁止写「属性名 \+ 数字」/);
  assert.match(shell, /setStatLeakLabels/);
});

test('正文剥离_MEMO注释不展示', () => {
  const raw = '春杏低声道：「世子爷还在怀远堂。」\n<!--MEMO:萧景琰 慕容芊芊相识-->\n窗外日头正高。';
  const out = stripProseNoise(raw);
  assert.ok(!/MEMO|<!--/.test(out));
  assert.match(out, /怀远堂/);
  assert.match(out, /日头正高/);
  assert.ok(!/MEMO/.test(dropStatLeaks(raw)));
});
