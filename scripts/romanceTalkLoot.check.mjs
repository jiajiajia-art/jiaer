import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const talk = readFileSync(join(root, 'Romance/src/components/TalkPanel.tsx'), 'utf8');
const loot = readFileSync(join(root, 'Romance/src/game/talkLoot.ts'), 'utf8');
const skin = readFileSync(join(root, 'Romance/src/lib/commSkin.ts'), 'utf8');

test('当面交谈_可获物与互动字段', () => {
  assert.match(talk, /items_give/);
  assert.match(talk, /grantTalkItems/);
  assert.match(talk, /notifyTalkLoot/);
  assert.match(talk, /INTERACTS_ANCIENT/);
  assert.match(talk, /talkRankOf/);
  assert.match(talk, /奴婢/);
  assert.match(talk, /行了行了/);
  assert.match(talk, /resolveTalkDisplay/);
  assert.match(loot, /export function grantTalkItems/);
  assert.match(loot, /romance:item-acquired/);
});

test('古风通讯提示_禁现代顶撞口吻', () => {
  assert.match(skin, /洋话|行了行了/);
  assert.match(skin, /奴婢/);
});
