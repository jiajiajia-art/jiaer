/**
 * 邮箱收件人：仅已结识；发送二次校验；UI 文案与列表一致。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { mailRecipientCandidates, mailRecipientError } from '../Romance/src/game/mailRecipients.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

function npc(id, name) {
  return { id, name, identity: '', affinity: 0, tags: [], interactions: [] };
}

test('开局仅五条相识_列表有五条无羂索', () => {
  const g = {
    npcs: [npc('gojo', '五条悟'), npc('kenjaku', '羂索')],
    sim: { metPeople: ['gojo'] },
  };
  const list = mailRecipientCandidates(g);
  assert.deepEqual(list.map((n) => n.id), ['gojo']);
  assert.equal(mailRecipientError(g, 'gojo'), null);
  assert.match(mailRecipientError(g, 'kenjaku') ?? '', /已结识/);
});

test('结识羂索后_下拉可选羂索', () => {
  const g = {
    npcs: [npc('gojo', '五条悟'), npc('kenjaku', '羂索')],
    sim: { metPeople: ['gojo', 'kenjaku'] },
  };
  assert.deepEqual(mailRecipientCandidates(g).map((n) => n.id), ['gojo', 'kenjaku']);
  assert.equal(mailRecipientError(g, 'kenjaku'), null);
});

test('失效收件人_报错且文案要求重选', () => {
  const g = { npcs: [npc('gojo', '五条悟')], sim: { metPeople: ['gojo'] } };
  assert.match(mailRecipientError(g, 'ghost') ?? '', /已结识|失效|重新选择/);
  assert.match(mailRecipientError(g, '') ?? '', /请选择/);
});

test('MailApp_源码用candidates并在发送时校验', () => {
  const src = read('Romance/src/components/phone/MailApp.tsx');
  assert.match(src, /mailRecipientCandidates/);
  assert.match(src, /mailRecipientError/);
  assert.match(src, /选择认识的人/);
  assert.doesNotMatch(src, /npcs\.filter\(\(n\) => n\.name && !n\.id\.startsWith\("stranger"\)\)/);
  assert.match(src, /return false/);
});

test('sendMail_未结识直接短路', () => {
  const link = read('Romance/src/game/phoneLink.ts');
  assert.match(link, /mailRecipientError/);
  assert.match(link, /if \(mailRecipientError\(g, toPid\)\) return g/);
});
