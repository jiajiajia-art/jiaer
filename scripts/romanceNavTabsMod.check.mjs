/**
 * 模组编辑器 · 底栏页签实时预览 + 顺序/显隐/超长提示契约
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');

test('ModEditorPanel_底栏页签应挂载NavTabsModEditor实时预览', () => {
  const panel = readFileSync(join(romance, 'components/ModEditorPanel.tsx'), 'utf8');
  assert.match(panel, /title="底栏 DIY"/);
  assert.match(panel, /NavTabsModEditor/);
  assert.match(panel, /navTabs=\{c\.navTabs\}/);
  assert.match(panel, /navSize=\{c\.navSize\}/);
});

test('NavTabsModEditor_应置顶实机同款预览并支持拖拽与显隐', () => {
  const ed = readFileSync(join(romance, 'components/NavTabsModEditor.tsx'), 'utf8');
  assert.match(ed, /底栏实时预览/);
  assert.match(ed, /NavGlyph/);
  assert.match(ed, /draggable/);
  assert.match(ed, /显示|隐藏/);
  assert.match(ed, /NAV_MAX_LABEL/);
  assert.match(ed, /navConfigWarnings/);
  assert.match(ed, /点页签看选中态/);
  assert.match(ed, /＋ 添加页签/);
  assert.match(ed, /添加底栏页签/);
  // 添加页签不触发玩法开关，空列表显示简短提示。
  assert.doesNotMatch(ed, /FEATURE_TAB_UNLOCK/);
  assert.doesNotMatch(ed, /将打开功能开关并添加到栏/);
  assert.match(ed, /暂无可添加的页签。/);
  assert.doesNotMatch(ed, /底栏只能编排已有牌位/);
  // 预览区块须排在可拖拽列表（cursor-grab）之前
  const previewIdx = ed.indexOf('底栏实时预览');
  const listIdx = ed.indexOf('cursor-grab');
  assert.ok(previewIdx >= 0 && listIdx > previewIdx, '实时预览应在拖拽列表上方');
});

test('navTabsConfig_解析与警告契约', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/navTabsConfig.ts')).href);
  assert.deepEqual(mod.navSizesFor(4), [4, 6, 8]);
  assert.deepEqual(mod.navSizesFor(2), [4, 6, 8]);
  const pool = mod.buildNavPool({ industryTab: true, phone: true, imageCrisis: true });
  assert.ok(pool.some((p) => p.id === 'home'));
  assert.ok(pool.some((p) => p.id === 'phone'));

  const slots = mod.resolveNavSlots(pool, [
    { id: 'home', on: true },
    { id: 'phone', label: '灵犀', on: true },
    { id: 'actions', on: false },
    { id: 'npc', on: false },
  ], 6);
  assert.equal(slots[0].id, 'home');
  assert.ok(slots.some((s) => s.id === 'phone' && s.label === '灵犀'));
  assert.ok(!slots.some((s) => s.id === 'actions'), 'DIY 隐藏的事业不得被补位顶回');
  assert.ok(!slots.some((s) => s.id === 'npc'), 'DIY 隐藏的人物不得被补位顶回');

  assert.ok(!pool.some((p) => p.id === 'sim' || p.id === 'quest'), '档案/支线不得进底栏池');
  const warns = mod.navConfigWarnings(
    [
      { id: 'home', label: '世界', on: true },
      { id: 'phone', label: '超级长名字', on: true },
      { id: 'npc', label: '', on: true },
      { id: 'image', label: '', on: true },
      { id: 'settings', label: '', on: true },
    ],
    4,
    pool.length,
  );
  assert.ok(warns.some((w) => w.includes('超过') || w.includes('超')));
  assert.ok(warns.some((w) => w.includes('容量') || w.includes('格')));

  const terms = mod.termsFromNavTabs([{ id: 'phone', label: '灵犀', on: true }]);
  assert.equal(terms.tabPhone, '灵犀');

  const packed = mod.compactNavConfig(
    [
      { id: 'home', on: true },
      { id: 'actions', on: true },
      { id: 'npc', on: true },
      { id: 'phone', on: true },
    ],
    4,
    pool.length,
  );
  assert.equal(packed.navTabs, undefined);
  assert.equal(packed.navSize, undefined);
});

test('MudChrome_resolveNav应委托navTabsConfig', () => {
  const chrome = readFileSync(join(romance, 'components/MudChrome.tsx'), 'utf8');
  assert.match(chrome, /resolveNavSlots/);
  assert.match(chrome, /navSizesFor/);
});

test('newGame_应从模组写入navTabs', () => {
  const store = readFileSync(join(romance, 'lib/store.ts'), 'utf8');
  assert.match(store, /worldNav\.navTabs/);
  assert.match(store, /navSize: worldNav\.navSize/);
});
