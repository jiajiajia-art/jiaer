/**
 * 场景「初遇」→ 人脉入册：回合落地 withNewcomers 自动 meetPerson；
 * scene_cast.present 为入册条件；仅正文点名不入册；按 id 去重。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { introState, meetPerson, withNewcomers } from '../Romance/src/game/npcIntro.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

function npc(id, name) {
  return { id, name, identity: '学生', affinity: 0, tags: [], interactions: [] };
}

function game(npcs, metPeople = []) {
  return {
    npcs,
    story: [],
    npcIntro: {},
    sim: { metPeople: [...metPeople] },
  };
}

test('npcIntro_源码_回合落地自动入册且默认非pending', () => {
  const src = read('Romance/src/game/npcIntro.ts');
  assert.match(src, /meetPerson\(g, id\)/);
  assert.match(src, /scene_cast\?\.present/);
  assert.match(src, /return "none"/);
  assert.doesNotMatch(src, /return "pending";\s*};/);
});

test('走廊scene_cast初遇三人_入册且相识计数更新', () => {
  const gojo = npc('gojo', '五条悟');
  const yuji = npc('yuji', '虎杖悠仁');
  const nobara = npc('nobara', '钉崎野蔷薇');
  const yuuta = npc('yuuta', '乙骨忧太');
  const roster = [gojo, yuji, nobara, yuuta];
  const prev = game(roster, ['gojo']);
  const next = game(roster, ['gojo']);
  const step = {
    scene_cast: { present: ['虎杖悠仁', '钉崎野蔷薇', '乙骨忧太', '五条悟'] },
  };
  const { g, ids } = withNewcomers(prev, next, [{ kind: 'narration', text: '走廊里站着几位同学。' }], step);
  assert.deepEqual(new Set(ids), new Set(['yuji', 'nobara', 'yuuta']));
  assert.deepEqual(new Set(g.sim.metPeople), new Set(['gojo', 'yuji', 'nobara', 'yuuta']));
  assert.equal(g.sim.metPeople.length, 4);
  assert.equal(introState(g, 'yuji'), 'met');
  assert.equal(introState(g, 'gojo'), 'met');
});

test('再次碰面同一批人_不重复入册不增计数', () => {
  const roster = [
    npc('gojo', '五条悟'),
    npc('yuji', '虎杖悠仁'),
    npc('nobara', '钉崎野蔷薇'),
    npc('yuuta', '乙骨忧太'),
  ];
  const met = ['gojo', 'yuji', 'nobara', 'yuuta'];
  const prev = game(roster, met);
  const next = game(roster, met);
  const step = { scene_cast: { present: ['虎杖悠仁', '钉崎野蔷薇', '乙骨忧太'] } };
  const { g, ids } = withNewcomers(prev, next, [], step);
  assert.deepEqual(ids, []);
  assert.deepEqual(g.sim.metPeople, met);
  assert.equal(g.sim.metPeople.length, 4);
});

test('仅正文点名未进present_不入册', () => {
  const roster = [npc('gojo', '五条悟'), npc('yuji', '虎杖悠仁')];
  const prev = game(roster, ['gojo']);
  const next = game(roster, ['gojo']);
  const { g, ids } = withNewcomers(
    prev,
    next,
    [{ kind: 'narration', text: '你想起虎杖悠仁说过的话。' }],
    { scene_cast: { present: [] } },
  );
  assert.deepEqual(ids, []);
  assert.deepEqual(g.sim.metPeople, ['gojo']);
});

test('曾有互动但未入册_scene_cast仍补登', () => {
  const yuji = { ...npc('yuji', '虎杖悠仁'), interactions: [{ text: '本回合在场', turn: 1, time: '' }] };
  const roster = [npc('gojo', '五条悟'), yuji];
  const prev = game(roster, ['gojo']);
  const next = game(roster, ['gojo']);
  const { g, ids } = withNewcomers(prev, next, [], { scene_cast: { present: ['虎杖悠仁'] } });
  assert.deepEqual(ids, ['yuji']);
  assert.ok(g.sim.metPeople.includes('yuji'));
});

test('对白开口_未相识者入册', () => {
  const roster = [npc('gojo', '五条悟'), npc('yuji', '虎杖悠仁')];
  const prev = game(roster, ['gojo']);
  const next = game(roster, ['gojo']);
  const { g, ids } = withNewcomers(
    prev,
    next,
    [{ kind: 'dialogue', speaker: '虎杖悠仁', text: '前辈！' }],
    {},
  );
  assert.deepEqual(ids, ['yuji']);
  assert.ok(g.sim.metPeople.includes('yuji'));
});

test('meetPerson_幂等按id去重', () => {
  const g0 = game([npc('yuji', '虎杖悠仁')], []);
  const g1 = meetPerson(g0, 'yuji');
  const g2 = meetPerson(g1, 'yuji');
  assert.deepEqual(g1.sim.metPeople, ['yuji']);
  assert.deepEqual(g2.sim.metPeople, ['yuji']);
  assert.equal(introState(g0, 'yuji'), 'none');
  assert.equal(introState(g2, 'yuji'), 'met');
});

test('HomeTab_初遇徽标仅显式pending', () => {
  const home = read('Romance/src/components/HomeTab.tsx');
  assert.match(home, /introState\(game, p\.id\) === "pending"/);
});
