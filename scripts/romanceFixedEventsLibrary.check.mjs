/**
 * 新建作品固定事件：事件库从空开始，不带娱乐圈 123 条预设 / 全部导入 / 分组导入。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveModEventLibrary } from '../Romance/src/game/resolveEventLibrary.ts';
import {
  draftModFromWorldGen,
  defaultWorldGenStep1,
  normalizeWorldGenStep1,
  contentIdsFromEditorSteps,
} from '../Romance/src/lib/worldGenWizard.ts';

const romance = join(dirname(fileURLToPath(import.meta.url)), '../Romance/src');
const read = (rel) => readFileSync(join(romance, rel), 'utf8');

const ENT_PRESET = /失约补救|署名协商|服装损坏|节目救场|排播延期|片场争执|Demo泄露|记者误引|支线与随机事件池|职业库/;

test('resolveModEventLibrary_缺省为空_不带娱乐圈预设', () => {
  const empty = resolveModEventLibrary();
  assert.deepEqual(empty.events, []);
  assert.deepEqual(empty.groups, []);
  assert.equal(resolveModEventLibrary(undefined, undefined).events.length, 0);
  assert.equal(resolveModEventLibrary([], []).events.length, 0);
});

test('resolveModEventLibrary_只用本作品事件与分组', () => {
  const withOwn = resolveModEventLibrary([{ id: 'my_ev', name: '自写', prompt: 'x', once: true }]);
  assert.equal(withOwn.events.length, 1);
  assert.equal(withOwn.events[0].id, 'my_ev');
  assert.equal(withOwn.groups[0].id, 'work_events');

  const grouped = resolveModEventLibrary(undefined, [{
    id: 'custom',
    kind: 'random',
    title: '我的分组',
    desc: '作者自建',
    events: [{ id: 'a1', name: '晨会', prompt: '开会', once: true }],
  }]);
  assert.equal(grouped.groups.length, 1);
  assert.equal(grouped.groups[0].title, '我的分组');
  assert.doesNotMatch(grouped.groups[0].title, ENT_PRESET);
});

test('向导种子_不含events与eventGroups与fixedEvents', () => {
  const s1 = normalizeWorldGenStep1({
    ...defaultWorldGenStep1(),
    title: '雾港',
    setting: '海边小镇',
  });
  const seed = draftModFromWorldGen({
    ...s1,
    editorStepIds: [...s1.editorStepIds],
    contentIds: contentIdsFromEditorSteps(s1.editorStepIds),
  });
  assert.equal(seed.content.events, undefined);
  assert.equal(seed.content.eventGroups, undefined);
  assert.equal(seed.content.fixedEvents, undefined);
});

test('blankMod与编辑器接线_新建无预设事件库', () => {
  const src = read('components/ModEditorPanel.tsx');
  // 功能注释：world 默认带开局资金 0 / 货币名；addon 仍 content:{}；二者都不得预置事件库
  assert.match(src, /export function blankMod/);
  assert.match(src, /kind === "world" \? \{ startMoney: 0, moneyLabel: "元" \} : \{\}/);
  assert.doesNotMatch(src, /blankMod[\s\S]{0,400}fixedEvents\s*:/);
  assert.doesNotMatch(src, /blankMod[\s\S]{0,400}eventGroups\s*:/);
  assert.match(src, /libraryEvents=\{c\.events\}/);
  assert.match(src, /libraryGroups=\{c\.eventGroups\}/);
  assert.match(src, /禁止回退娱乐圈/);
});

test('FixedEventsPanel_空库不渲染全部导入_模组走resolveModEventLibrary', () => {
  const src = read('components/FixedEventsPanel.tsx');
  assert.match(src, /resolveModEventLibrary/);
  assert.match(src, /emptyLib/);
  // 空库文案改为回到编辑新建或套用模板，不再写「不会预置娱乐圈事件」
  assert.match(src, /事件库还是空的。回到「编辑」新建，或用「我的模板」套用。/);
  assert.match(src, /emptyLib \? \([\s\S]*EmptyState[\s\S]*\) : \([\s\S]*全部导入/);
  assert.doesNotMatch(src, ENT_PRESET);
  // 模组模式必须走本作品解析，禁止用 getWorld* 当库源
  assert.match(src, /modMode\s*\n\s*\? resolveModEventLibrary/);
});

test('FixedEventsPanel_事件编辑移除支线提示时限后续事件事件链与关键词', () => {
  const panel = read('components/FixedEventsPanel.tsx');
  const advanced = read('components/EventAdvanced.tsx');
  assert.doesNotMatch(panel, /label="事件选项/);
  assert.doesNotMatch(panel, /label="结束关键词/);
  assert.doesNotMatch(panel, /＋ 添加选项/);
  assert.doesNotMatch(panel, /ChoicesEditor|ChoiceAdvanced/);
  assert.doesNotMatch(panel, /placeholder="如：婚礼落幕、宾客散尽"/);
  assert.doesNotMatch(panel, /每回合持续.*结束词/);
  assert.doesNotMatch(panel, /玩家看到的提示与时限|后续事件（触发后激活|事件链（可不填）|关键词触发（可不填）|ChainEditor/);
  assert.doesNotMatch(advanced, /ChainEditor/);
  assert.match(panel, /触发后的属性变化/);
  assert.match(panel, /开局提示词/);
  assert.doesNotMatch(advanced, /ChoiceAdvanced|隐藏分支/);
});
test('CondRow_功能扩展MOD无扩展包时不硬塞选项_并提示改用常用条件', () => {
  const panel = read('components/FixedEventsPanel.tsx');
  assert.match(panel, /hasExtList\("vars"\)/);
  assert.match(panel, /功能扩展 MOD（需先导入扩展包）/);
  assert.match(panel, /改用常用条件/);
  assert.match(panel, /当前没有可用的功能扩展 MOD/);
  assert.doesNotMatch(panel, /<option value="modCfg">MOD 配置分支<\/option>/);
  assert.doesNotMatch(panel, /（先导入功能 MOD）/);
});

test('CondRow_EffectRow_删除钮必须是删除文字按钮', () => {
  const panel = read('components/FixedEventsPanel.tsx');
  // 功能注释：曾出现空 button / 仅 ×，现统一为可见「删除」按钮，并钉在行右侧不跟字段换行
  assert.match(panel, /aria-label="删除条件">删除<\/button>/);
  assert.match(panel, /aria-label="删除效果">删除<\/button>/);
  assert.match(panel, /删除钮钉在行右侧/);
  assert.match(panel, /shrink-0 self-center/);
  assert.match(panel, /simple\?:/);
  assert.match(panel, /更多条件…/);
  assert.doesNotMatch(panel, /onClick=\{onDelete\} className="[^"]*"><\/button>/);
});
