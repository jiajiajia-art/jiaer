/**
 * 当面交谈显示：加微信时保留说话过程，不被结果摘要盖掉。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  isTalkNarrationAside,
  isTalkResultSummary,
  liveTalkText,
  mergeTalkDisplayText,
  proseBeforeTalkJson,
  resolveTalkDisplay,
  talkBubbles,
} from '../Romance/src/game/talkDisplay.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const talkPanel = readFileSync(join(root, 'Romance/src/components/TalkPanel.tsx'), 'utf8');

test('加微信_JSON前旁白与短结果reply_应保留说话过程', () => {
  const speech = '你还真是会挑时候，现在还有更重要的事情要办';
  const raw = `${speech}\n{"mode":"talk","reply":"先搁置微信申请","wx":"shelve","memo":"对方搁置了申请"}`;
  const { parsed, display } = resolveTalkDisplay(raw);
  assert.equal(parsed?.wx, 'shelve');
  assert.match(display, /你还真是会挑时候/);
  assert.doesNotMatch(display, /^先搁置微信申请$/);
  assert.ok(display.includes(speech));
});

test('流式中途出现reply字段_不得冲掉已露出的旁白', () => {
  const mid = '你还真是会挑时候，现在还有更重要的事情要办\n{"mode":"talk","reply":"同意加微信","wx":"agree"';
  const live = liveTalkText(mid);
  assert.match(live, /你还真是会挑时候/);
  assert.ok(!isTalkResultSummary(live) || live.includes('你还真是会挑时候'));
});

test('纯JSON长reply_气泡不再先砍到300字', () => {
  const long = '甲'.repeat(350);
  const raw = JSON.stringify({ mode: 'talk', reply: long, wx: 'shelve' });
  const { display } = resolveTalkDisplay(raw);
  const bubbles = talkBubbles(display);
  assert.equal(bubbles.length, 1);
  assert.ok(bubbles[0].length > 300, '旧逻辑 slice(0,300) 会丢后半段旁白');
});

test('结果摘要识别_同意拒绝搁置短句', () => {
  assert.equal(isTalkResultSummary('婉拒了微信请求'), true);
  assert.equal(isTalkResultSummary('你还真是会挑时候，现在还有更重要的事情要办'), false);
});

test('merge_结果句不得覆盖台词', () => {
  const merged = mergeTalkDisplayText(
    '你还真是会挑时候，现在还有更重要的事情要办',
    '把微信申请先搁置了',
  );
  assert.match(merged, /你还真是会挑时候/);
  assert.equal(proseBeforeTalkJson('旁白{"a":1}'), '旁白');
});

test('TalkPanel_接入talkDisplay且禁止旧300字截断', () => {
  assert.match(talkPanel, /resolveTalkDisplay/);
  assert.match(talkPanel, /faceTalkLiveText/);
  assert.match(talkPanel, /talkBubbles/);
  assert.match(talkPanel, /禁止第三人称旁白/);
  assert.doesNotMatch(talkPanel, /\.slice\(0,\s*300\)\.split\(\\n\+\)/);
});

test('当面交谈_语气旁白与舞台调度不进气泡', () => {
  assert.equal(isTalkNarrationAside('她语气还是平的，听不出恼。'), true);
  assert.equal(isTalkNarrationAside('红盖头下，你只听见她又近半步。那串念珠从袖口滑出来，拨了两下，不快。'), true);
  assert.equal(isTalkNarrationAside('「点头不算答话。我问你叫什么，你答我一声。」'), false);
  assert.equal(isTalkNarrationAside('（轻轻点头）'), false);
  assert.equal(isTalkNarrationAside('你还真是会挑时候，现在还有更重要的事情要办'), false);
  const bubbles = talkBubbles([
    '红盖头下，你只听见她又近半步。那串念珠从袖口滑出来，拨了两下，不快。',
    '「点头不算答话。我问你叫什么，你答我一声。」',
    '她语气还是平的，听不出恼。',
  ].join('\n'));
  assert.deepEqual(bubbles, ['「点头不算答话。我问你叫什么，你答我一声。」']);
});
