/**
 * 编辑器模块 AI 补全 / 从现有设定提取：优先复用已有地点，空字段写入，覆盖与重复须决策。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const load = (p) => import(pathToFileURL(join(romance, p)).href);
const read = (rel) => readFileSync(join(romance, rel), 'utf8');

const rooms = [
  { id: 'huangjue', name: '皇觉寺' },
  { id: 'zhongli', name: '钟离村' },
  { id: 'temple', name: '荒废土地庙' },
];

test('resolveRoomRefs_按名对回已有皇觉寺_不新增', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  const hit = mod.resolveRoomRefs(['皇觉寺', 'zhongli', '不存在的山'], rooms);
  assert.deepEqual(hit.ids, ['huangjue', 'zhongli']);
  assert.deepEqual(hit.unresolved, ['不存在的山']);
});

test('planFactionAiMerge_势力范围关联已有地点_blockedNewRooms记录未识别', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  const existing = [{ id: 'fac_1', name: '皇觉寺僧众', desc: '', rooms: undefined }];
  const plan = mod.planFactionAiMerge(
    existing,
    [{ id: 'fac_1', name: '皇觉寺僧众', desc: '寺内僧人与香客', rooms: ['皇觉寺', '幽灵谷'] }],
    rooms,
    { focusId: 'fac_1' },
  );
  assert.ok(plan.fills.some((f) => f.field === 'rooms' && f.kind === 'empty' && f.to.includes('huangjue')));
  assert.ok(plan.blockedNewRooms.includes('幽灵谷'));
  const applied = mod.applyFactionAiMerge(existing, plan, mod.defaultModuleAiDecisions(plan));
  assert.deepEqual(applied[0].rooms, ['huangjue']);
  assert.equal(applied[0].desc, '寺内僧人与香客');
});

test('applyRoomAiMerge_同名皇觉寺强制复用_地点列表不增重复', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  const existing = {
    huangjue: { name: '皇觉寺', desc: '古寺青苔' },
    zhongli: { name: '钟离村', desc: '村口老槐' },
  };
  const plan = mod.planRoomAiMerge(existing, [
    { id: 'room_new', name: '皇觉寺', desc: '应复用而非新建' },
    { id: 'ferry', name: '淮河渡口', desc: '新地点可建' },
  ]);
  assert.ok(plan.duplicates.some((d) => d.existingId === 'huangjue'));
  const next = mod.applyRoomAiMerge(existing, plan, mod.defaultModuleAiDecisions(plan));
  const huangjueIds = Object.entries(next).filter(([, r]) => mod.normalizeEntityName(r.name) === mod.normalizeEntityName('皇觉寺'));
  assert.equal(huangjueIds.length, 1, '不得出现两个皇觉寺');
  assert.ok(next.huangjue);
  assert.ok(next.ferry, '全新地点仍可新增');
  assert.equal(next.huangjue.desc, '古寺青苔', '默认不覆盖已有描述');
});

test('overwrite_须确认才覆盖已有字段', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  const existing = [{ id: 'fac_1', name: '青云门', desc: '作者手写简介', rooms: ['huangjue'] }];
  const plan = mod.planFactionAiMerge(
    existing,
    [{ id: 'fac_1', name: '青云门', desc: 'AI 想覆盖的简介', rooms: ['zhongli'] }],
    rooms,
    { focusId: 'fac_1' },
  );
  assert.ok(plan.fills.some((f) => f.field === 'desc' && f.kind === 'overwrite'));
  const keep = mod.applyFactionAiMerge(existing, plan, mod.defaultModuleAiDecisions(plan));
  assert.equal(keep[0].desc, '作者手写简介');
  assert.deepEqual(keep[0].rooms, ['huangjue']);
  const decisions = mod.defaultModuleAiDecisions(plan);
  for (const f of plan.fills.filter((x) => x.kind === 'overwrite')) {
    decisions.overwrite[mod.fieldDecisionKey(f.entityId, f.field)] = true;
  }
  const overwritten = mod.applyFactionAiMerge(existing, plan, decisions);
  assert.equal(overwritten[0].desc, 'AI 想覆盖的简介');
  assert.deepEqual(overwritten[0].rooms, ['zhongli']);
});

test('duplicate_势力同名默认reuse不新建', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  // 功能注释：已有简介非空时默认不覆盖；空字段（简介/范围）才自动写入
  const existing = [{ id: 'fac_old', name: '郭字营', desc: '' }];
  const plan = mod.planFactionAiMerge(
    existing,
    [{ id: 'fac_new', name: '郭字营', desc: '补全简介', rooms: ['钟离村'] }],
    rooms,
  );
  assert.ok(plan.duplicates.some((d) => d.existingId === 'fac_old' && d.proposedId === 'fac_new'));
  const next = mod.applyFactionAiMerge(existing, plan, mod.defaultModuleAiDecisions(plan));
  assert.equal(next.length, 1);
  assert.equal(next[0].id, 'fac_old');
  assert.equal(next[0].desc, '补全简介');
  assert.deepEqual(next[0].rooms, ['zhongli']);
});

test('shouldOfferExtractFromSettings_提示词长且结构空才展示', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  assert.equal(
    mod.shouldOfferExtractFromSettings({
      scriptTone: 'x'.repeat(200),
      factionCount: 0,
      npcCount: 0,
      roomCount: 2,
      endingCount: 0,
    }),
    true,
  );
  assert.equal(
    mod.shouldOfferExtractFromSettings({
      scriptTone: 'x'.repeat(200),
      factionCount: 2,
      npcCount: 3,
      roomCount: 4,
      endingCount: 1,
    }),
    false,
  );
  assert.equal(
    mod.shouldOfferExtractFromSettings({
      scriptTone: '短',
      factionCount: 0,
      npcCount: 0,
      roomCount: 0,
      endingCount: 0,
    }),
    false,
  );
});

test('planExtractFromSettings_复用皇觉寺id', async () => {
  const mod = await load('lib/moduleAiComplete.ts');
  const raw = JSON.stringify({
    factions: [{ id: 'f1', name: '寺僧', rooms: ['皇觉寺'] }],
    npcs: [],
    rooms: [{ id: 'dup', name: '皇觉寺', desc: '重复' }],
    endings: [{ id: 'e1', title: '还俗', body: '放下戒刀' }],
  });
  const plans = mod.planExtractFromSettings(
    raw,
    {
      factions: [],
      npcs: [],
      rooms: { huangjue: { name: '皇觉寺', desc: '已有' } },
      endings: [],
    },
    ['factions', 'rooms', 'endings'],
  );
  assert.deepEqual(plans.factions.proposed[0].rooms, ['huangjue']);
  const roomsNext = mod.applyRoomAiMerge(
    { huangjue: { name: '皇觉寺', desc: '已有' } },
    plans.rooms,
    mod.defaultModuleAiDecisions(plans.rooms),
  );
  assert.equal(Object.keys(roomsNext).filter((id) => roomsNext[id].name === '皇觉寺').length, 1);
});

test('UI契约_编辑器挂载AI补全与提取入口', () => {
  const editor = read('components/ModEditorPanel.tsx');
  assert.match(editor, /从现有设定提取/);
  assert.match(editor, /ModuleAiCompleteControls/);
  assert.match(editor, /shouldOfferExtractFromSettings/);
  assert.match(editor, /applyModuleAiPatch/);
  const factions = read('components/FactionsEditor.tsx');
  assert.match(factions, /AI 补全/);
  assert.doesNotMatch(factions, /window\.confirm\(/);
  assert.match(factions, /confirmDelete/);
  const endings = read('components/EndingsPanel.tsx');
  assert.match(endings, /ModuleAiCompleteControls/);
  const controls = read('components/ModuleAiCompleteControls.tsx');
  assert.match(controls, /stopPropagation/);
  assert.match(controls, /复用已有/);
  assert.match(controls, /只补空字段/);
});
