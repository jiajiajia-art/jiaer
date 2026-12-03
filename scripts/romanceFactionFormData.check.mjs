/**
 * 势力「表单 ↔ 数据」回归：
 * - authorFactionsOf 只认有名字的势力，startFactions 覆盖同 id 旧阵营
 * - healFactionRefs 清掉已删 / 未命名势力条件
 * - 编辑器下拉 / 审计 / 展示 / 开局补齐都走同一口径，禁止再露出 fac_xxx
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const read = (rel) => readFileSync(join(romance, rel), 'utf8');

const author = await import(pathToFileURL(join(romance, 'lib/authorFactions.ts')).href);
const heal = await import(pathToFileURL(join(romance, 'lib/modSaveHeal.ts')).href);

test('authorFactionsOf_无名称不进列表_同id以startFactions为准', () => {
  const list = author.authorFactionsOf({
    factions: [
      { id: 'fac_old', name: '旧港帮' },
      { id: 'fac_empty', name: '   ' },
      { id: 'fac_shared', name: '旧名' },
    ],
    creation: {
      startFactions: [
        { id: 'fac_shared', name: '新名' },
        { id: 'fac_ok', name: '青云门' },
        { id: 'fac_blank', name: '' },
      ],
    },
  });
  const byId = Object.fromEntries(list.map((f) => [f.id, f.name]));
  assert.equal(byId.fac_old, '旧港帮');
  assert.equal(byId.fac_shared, '新名');
  assert.equal(byId.fac_ok, '青云门');
  assert.equal('fac_empty' in byId, false);
  assert.equal('fac_blank' in byId, false);
  assert.deepEqual(author.authorFactionIds({
    creation: { startFactions: [{ id: 'fac_ok', name: '青云门' }, { id: 'x', name: '' }] },
  }), new Set(['fac_ok']));
});

test('healFactionRefs_删除已删与未命名势力条件_保留合法项', () => {
  const content = {
    creation: {
      startFactions: [
        { id: 'fac_ok', name: '青云门' },
        { id: 'fac_empty', name: '  ' },
      ],
    },
    factions: [{ id: 'fac_legacy', name: '旧阵营' }],
    storylines: [{
      id: 'sl_main',
      name: '主线',
      nodes: [{
        id: 'qn_1',
        name: '黎明抉择',
        conds: [
          { kind: 'npcFaction', faction: 'fac_2opblc' },
          { kind: 'npcFaction', faction: 'fac_empty' },
          { kind: 'factionTerritory', faction: 'fac_legacy' },
          { kind: 'npcFaction', faction: 'fac_ok' },
          { kind: 'faction', key: 'fac_2opblc', op: 'gte', value: 10 },
          { kind: 'time', unit: 'day', op: 'gte', value: 1 },
        ],
      }],
    }],
  };
  const notes = heal.healFactionRefs(content);
  const conds = content.storylines[0].nodes[0].conds;
  assert.equal(conds.length, 3);
  assert.equal(conds[0].kind, 'factionTerritory');
  assert.equal(conds[0].faction, 'fac_legacy');
  assert.equal(conds[1].faction, 'fac_ok');
  assert.equal(conds[2].kind, 'time');
  assert.ok(notes.some((n) => /势力/.test(n)));
});

test('prepareModForSave_会跑healFactionRefs', () => {
  const dirty = {
    id: 'fac-world',
    name: '势力对齐世界',
    version: '0.1.0',
    kind: 'world',
    content: {
      rooms: { a: { name: '庙', desc: '土地庙', exits: {} } },
      startRoom: 'a',
      creation: { startFactions: [{ id: 'fac_ok', name: '义军' }] },
      storylines: [{
        id: 'sl',
        name: '主线',
        nodes: [{ id: 'n1', name: '一步', conds: [{ kind: 'npcFaction', faction: 'fac_2opblc' }] }],
      }],
    },
  };
  const { mod, notes } = heal.prepareModForSave(dirty);
  assert.equal(mod.content.storylines[0].nodes[0].conds.length, 0);
  assert.ok(notes.some((n) => /势力/.test(n)));
});

test('源码契约_编辑器下拉审计展示开局都走authorFactionsOf', () => {
  const panel = read('components/ModEditorPanel.tsx');
  assert.match(panel, /authorFactionsOf/);
  assert.match(panel, /factions: authorFactionsOf\(c\)/);
  assert.match(panel, /namedFactions\.map/);
  assert.doesNotMatch(
    panel,
    /factions: \[\.\.\.\(c\.factions \?\? \[\]\), \.\.\.startFactions\.filter/,
    '条件下拉不得再手拼旧阵营+表单混表',
  );

  const audit = read('game/refAudit.ts');
  assert.match(audit, /case "npcFaction": case "factionTerritory"/);

  const nmod = read('mods/nmod.ts');
  assert.match(nmod, /authorFactionsOf\(c\)/);
  assert.match(nmod, /factions: auditFactions/);

  const rule = read('components/ruleText.ts');
  assert.match(rule, /authorFactionsOf\(getWorld\(\)\.content\)/);
  assert.match(rule, /未知势力/);
  assert.doesNotMatch(rule, /liveFactions\(\)\.find\(\(f\) => f\.id === id\)\?\.name \?\? id/);

  const ctx = read('store/GameContext.tsx');
  assert.match(ctx, /authorFactionsOf\(getWorld\(\)\.content\)/);
  assert.match(ctx, /ensureSaveFactionsFromWorld/);
  assert.match(ctx, /withWorldFactions/);

  const factionsTs = read('game/factions.ts');
  assert.match(factionsTs, /export function ensureSaveFactionsFromWorld/);

  const editor = read('components/FactionsEditor.tsx');
  assert.match(editor, /还有势力没起名/);

  const healSrc = read('lib/modSaveHeal.ts');
  assert.match(healSrc, /healFactionRefs\(content\)/);
  assert.match(healSrc, /authorFactionIds\(content\)/);
});

test('ensureSaveFactionsFromWorld_只补有名字的缺失势力', async () => {
  const { ensureSaveFactionsFromWorld } = await import(pathToFileURL(join(romance, 'game/factions.ts')).href);
  const g0 = { factions: [{ id: 'fac_have', name: '已有' }] };
  const next = ensureSaveFactionsFromWorld(
    g0,
    [
      { id: 'fac_have', name: '已有' },
      { id: 'fac_new', name: '新军' },
      { id: 'fac_empty', name: '  ' },
    ],
    [{ id: 'npc_a', factionId: 'fac_new' }],
  );
  assert.notEqual(next, g0);
  assert.equal(next.factions.length, 2);
  assert.equal(next.factions[1].id, 'fac_new');
  assert.equal(next.factions[1].name, '新军');
  assert.deepEqual(next.factions[1].members, [{ npc: 'npc_a', stance: 'member' }]);
  const same = ensureSaveFactionsFromWorld(next, [{ id: 'fac_have', name: '已有' }, { id: 'fac_new', name: '新军' }]);
  assert.equal(same, next);
});
