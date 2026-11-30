/**
 * 多开场方案：规范化、默认镜像、游玩路线与选择页门槛
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createBlankOpeningScheme,
  createDefaultOpeningScheme,
  normalizeOpeningSchemes,
  removeOpeningScheme,
  setDefaultOpeningScheme,
  shouldShowOpeningSchemePicker,
  syncWorldOpeningFromSchemes,
  validateOpeningSchemes,
} from '../src/lib/galgame/openingSchemes.ts';
import {
  buildOpeningRoutesFromSchemes,
  buildPlayOpeningRoutes,
  resolveOpeningRouteSelection,
} from '../src/lib/galgame/gameStartConfig.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('normalizeOpeningSchemes_空输入用preamble兜底默认方案', () => {
  const list = normalizeOpeningSchemes(null, {
    preamble: '旁白A',
    initialPlot: '剧情A',
  });
  assert.equal(list.length, 1);
  assert.equal(list[0].isDefault, true);
  assert.equal(list[0].preamble, '旁白A');
  assert.equal(list[0].initialPlot, '剧情A');
});

test('syncWorldOpeningFromSchemes_默认方案镜像到preamble', () => {
  const synced = syncWorldOpeningFromSchemes([
    {
      id: 'a',
      name: '侍女线',
      preamble: '侍女开场',
      initialPlot: '侍女剧情',
      isDefault: true,
      order: 0,
    },
    {
      id: 'b',
      name: '公主线',
      preamble: '公主开场',
      initialPlot: '公主剧情',
      isDefault: false,
      order: 1,
    },
  ]);
  assert.equal(synced.preamble, '侍女开场');
  assert.equal(synced.initialPlot, '侍女剧情');
  assert.equal(synced.openingSchemes.length, 2);
});

test('shouldShowOpeningSchemePicker_多于一套才弹', () => {
  assert.equal(shouldShowOpeningSchemePicker([createDefaultOpeningScheme()]), false);
  assert.equal(
    shouldShowOpeningSchemePicker([
      createDefaultOpeningScheme({ name: 'A' }),
      createBlankOpeningScheme({ name: 'B' }),
    ]),
    true,
  );
});

test('removeOpeningScheme_禁止删光', () => {
  const only = normalizeOpeningSchemes([createDefaultOpeningScheme()]);
  const bad = removeOpeningScheme(only, only[0].id);
  assert.equal(bad.ok, false);
});

test('setDefaultOpeningScheme_仅一条默认', () => {
  const next = setDefaultOpeningScheme(
    [
      { id: 'a', name: 'A', preamble: '1', initialPlot: '1', isDefault: true },
      { id: 'b', name: 'B', preamble: '2', initialPlot: '2', isDefault: false },
    ],
    'b',
  );
  assert.equal(next.find((s) => s.id === 'b')?.isDefault, true);
  assert.equal(next.find((s) => s.id === 'a')?.isDefault, false);
});

test('validateOpeningSchemes_缺开场白失败', () => {
  const bad = validateOpeningSchemes([
    { id: 'a', name: '侍女', preamble: '', initialPlot: '剧情', isDefault: true },
  ]);
  assert.equal(bad.ok, false);
});

test('buildPlayOpeningRoutes_优先openingSchemes', () => {
  const routes = buildPlayOpeningRoutes({
    openingSchemes: [
      {
        id: 'maid',
        name: '侍女线',
        preamble: '你是侍女',
        initialPlot: '潜入宫廷',
        tags: ['侍女'],
        isDefault: true,
      },
      {
        id: 'princess',
        name: '公主线',
        preamble: '你是公主',
        initialPlot: '宫廷危机',
        tags: ['公主'],
      },
    ],
    keyEvents: [{ title: '旧故事线', description: '不应优先' }],
    preamble: '旧旁白',
    initialPlot: '旧剧情',
  });
  assert.equal(routes.length, 2);
  assert.equal(routes[0].id, 'maid');
  assert.equal(routes[0].openingMonologue, '你是侍女');
  assert.equal(routes[0].openingPlot, '潜入宫廷');
  assert.deepEqual(routes[0].tags, ['侍女']);
});

test('buildPlayOpeningRoutes_无schemes回退keyEvents', () => {
  const routes = buildPlayOpeningRoutes({
    keyEvents: [{ title: '线一', description: '描述一' }],
    preamble: '旁白',
    initialPlot: '剧情',
  });
  assert.equal(routes.length, 1);
  assert.match(routes[0].title, /线一/);
});

test('resolveOpeningRouteSelection_带回openingPlot', () => {
  const routes = buildOpeningRoutesFromSchemes([
    {
      id: 'princess',
      name: '公主线',
      preamble: '公主旁白',
      initialPlot: '公主骨架',
      isDefault: true,
    },
  ]);
  const sel = resolveOpeningRouteSelection(routes, 'princess');
  assert.equal(sel.ok, true);
  assert.equal(sel.openingMonologue, '公主旁白');
  assert.equal(sel.openingPlot, '公主骨架');
});

test('编辑器与游玩须接入开场方案', () => {
  const worldPanel = readFileSync(
    join(root, 'src/components/GameSettingEditor/WorldPanel/WorldPanel.tsx'),
    'utf8',
  );
  assert.match(worldPanel, /OpeningSchemesSection/);
  assert.match(worldPanel, /openingSchemes/);
  assert.match(worldPanel, /hideOpeningContent/);

  const galgame = readFileSync(join(root, 'src/page/Galgame.tsx'), 'utf8');
  assert.match(galgame, /buildPlayOpeningRoutes/);
  assert.match(galgame, /GameStartWizard/);
  assert.match(galgame, /needsOpeningSchemePick/);
  assert.match(galgame, /openingPlot/);
  // 功能注释：普通「开始游戏」不带 bootNewStart，选择页不得再绑该门闩
  assert.match(galgame, /needsOpeningSchemePick && !openingRouteId/);
  assert.doesNotMatch(
    galgame,
    /needsOpeningSchemePick && bootNewStart && !openingRouteId/,
  );
  assert.match(galgame, /schemePickOnly/);
});

test('GameStartWizard_schemePickOnly隐藏姓名性别', () => {
  const wizard = readFileSync(
    join(root, 'src/components/Galgame/GameStartWizard.tsx'),
    'utf8',
  );
  assert.match(wizard, /schemePickOnly/);
  assert.match(wizard, /开场方案 \*/);
  assert.match(wizard, /!schemePickOnly/);
});
