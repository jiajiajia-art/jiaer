/**
 * 生成世界首屏「将生成的内容」UI 契约：
 * - 不再暴露模组全选/清空/逐项勾选
 * - 固定生成完整基础世界；扩展玩法只走编辑器「添加玩法」
 * - 正式文案预览六项基础能力
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const wizUi = readFileSync(join(romance, 'components/WorldGenWizard.tsx'), 'utf8');

test('生成内容区_改为正式预览_禁止模组勾选与扩展展开', () => {
  const idx = wizUi.indexOf('将生成的内容');
  assert.ok(idx >= 0, '须有「将生成的内容」预览卡');
  const section = wizUi.slice(idx, wizUi.indexOf('world-gen-dock', idx));

  assert.doesNotMatch(section, /首次默认只生成基础世界/);
  assert.doesNotMatch(section, /展开扩展玩法/);
  assert.doesNotMatch(section, /收起扩展玩法/);
  assert.doesNotMatch(section, /含扩展全选/);
  assert.doesNotMatch(wizUi, /selectAllIncludingExtended/);
  assert.doesNotMatch(wizUi, /showExtendedModules/);
  assert.doesNotMatch(section, /tieredModules\.extended/);

  // 禁止再暴露全选/清空与逐项勾选
  assert.doesNotMatch(section, />\s*全选\s*</);
  assert.doesNotMatch(section, />\s*清空\s*</);
  assert.doesNotMatch(wizUi, /renderModulePicker\s*\(/);
  assert.doesNotMatch(wizUi, /selectAllModules|clearAllModules/);
  assert.doesNotMatch(wizUi, /selectedCount|allCount/);

  assert.match(section, /WORLD_GEN_BASICS_PREVIEW/);
  assert.match(section, /完整基础世界/);
  assert.match(section, /添加玩法/);
  assert.match(wizUi, /ensureBasicsScope/);
  assert.match(wizUi, /DEFAULT_WORLD_GEN_EDITOR_STEP_IDS/);
});

test('规范化_扩展玩法id一律剥掉只留基础世界', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/worldGenWizard.ts')).href);
  const base = {
    title: '雾港来信',
    setting: '海边旅店。',
    aiPolish: true,
    engineId: 'balanced',
    contentIds: [],
  };
  const mixed = mod.normalizeWorldGenStep1({
    ...base,
    editorStepIds: ['prompt', 'npcs', 'pregnancy', 'gigs', 'cars', 'playModInstalls'],
    scopeVersion: mod.WORLD_GEN_SCOPE_VERSION,
  });
  assert.deepEqual(mixed.editorStepIds, ['prompt', 'npcs']);
  for (const id of ['pregnancy', 'gigs', 'cars', 'playModInstalls']) {
    assert.ok(!mixed.editorStepIds.includes(id), id);
  }

  assert.match(
    mod.validateWorldGenStep1({ ...base, editorStepIds: ['prompt', 'cars'] }) || '',
    /添加玩法/,
  );
  assert.equal(mod.validateWorldGenStep1({ ...base, editorStepIds: ['prompt', 'npcs'] }), null);
});

test('提交前_强制回写基础全套模组', () => {
  assert.match(wizUi, /ensureBasicsScope/);
  assert.match(wizUi, /DEFAULT_WORLD_GEN_EDITOR_STEP_IDS/);
  assert.match(wizUi, /contentIdsFromEditorSteps\(editorStepIds\)/);
});

test('WORLD_GEN_BASICS_PREVIEW_六项正式文案', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/worldGenWizard.ts')).href);
  assert.equal(mod.WORLD_GEN_BASICS_PREVIEW.length, 6);
  assert.deepEqual(
    mod.WORLD_GEN_BASICS_PREVIEW.map((x) => x.label),
    ['人物', '地点', '建角', '时间', '剧情', '规则'],
  );
  for (const row of mod.WORLD_GEN_BASICS_PREVIEW) {
    assert.ok(row.tip && row.tip.length >= 4, row.label);
    assert.doesNotMatch(row.tip, /怎么玩|帮你|好听/);
  }
});
