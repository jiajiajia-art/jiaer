/**
 * 世界书：地点/人物可选；详细设定·节日并入同一份；有依赖时触发 OR（地点 / 人物 / 关键词）。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  blankPlayerWorldBookEntry,
  blankWorldBookEntry,
  foldLoreFestivalsIntoWorldBook,
  isWorldBookPlayerVisible,
  listPlayerVisibleWorldBook,
  withWorldBookDeps,
  worldBookBindRooms,
  worldBookDepHit,
  worldBookHasDeps,
  worldBookMissingDepsErrors,
} from '../Romance/src/lib/worldBookDeps.ts';

const romance = join(dirname(fileURLToPath(import.meta.url)), '../Romance/src');
const read = (rel) => readFileSync(join(romance, rel), 'utf8');
const entNames = /天光小区|启星事务所|浮光影视基地/;

test('worldBookDeps_无依赖也可保存_有依赖仍可读', () => {
  const bare = { id: 'wb1', title: '雾港', keywords: ['雾'], content: '海边', enabled: true };
  // 功能注释：地点/人物已可选，保存校验恒为空
  assert.deepEqual(worldBookMissingDepsErrors([bare]), []);
  assert.equal(worldBookHasDeps(bare), false);
  const ok = withWorldBookDeps(bare, ['inn'], []);
  assert.equal(worldBookHasDeps(ok), true);
  assert.deepEqual(worldBookMissingDepsErrors([ok]), []);
  assert.deepEqual(worldBookBindRooms(ok), ['inn']);
});

test('worldBookDeps_详细设定并入世界书后清掉lore', () => {
  const folded = foldLoreFestivalsIntoWorldBook({
    worldBook: [{ id: 'wb0', title: '既有', keywords: [], content: 'x', enabled: true, bindRooms: ['inn'] }],
    lore: [{
      id: 'r1', name: '雾港', brief: '港', detail: '大雾码头', rooms: ['inn'],
      chars: [{ id: 'c1', name: '阿宁', brief: '掌柜', detail: '管账', npcId: 'a' }],
    }],
    festivals: [{ id: 'f1', name: '灯会', date: '01-15', detail: '放花灯' }],
  });
  assert.equal(folded.lore, undefined);
  assert.equal(folded.festivals, undefined);
  assert.ok(folded.worldBook.some((e) => e.id === 'wb_lore_r1' && e.bindRooms?.includes('inn')));
  assert.ok(folded.worldBook.some((e) => e.id === 'wb_lore_c1' && e.bindNpcs?.includes('a')));
  const fest = folded.worldBook.find((e) => e.id === 'wb_fest_f1');
  assert.ok(fest);
  assert.equal(fest.enabled, false);
});

test('worldBookDepHit_地点人物OR_子地点路径也算命中', () => {
  const e = withWorldBookDeps(
    { id: 'r', title: '客栈', keywords: [], content: '规矩', enabled: true },
    ['inn'],
    ['ning'],
  );
  assert.equal(worldBookDepHit(e, { room: 'inn' }), true);
  assert.equal(worldBookDepHit(e, { room: 'attic', roomPath: ['world', 'inn', 'attic'] }), true);
  assert.equal(worldBookDepHit(e, { room: 'dock', roomPath: ['world', 'dock'], npcIds: [] }), false);
  assert.equal(worldBookDepHit(e, { room: 'dock', npcIds: ['ning'] }), true);
  assert.equal(worldBookDepHit(e, { npcIds: ['other'] }), false);
  assert.equal(worldBookDepHit({ id: 'b', title: '裸', keywords: [], content: 'x', enabled: true }, { room: 'inn' }), false);
});
test('worldbookPick_有依赖时用地点人物关键词OR触发', () => {
  const src = read('game/worldbookPick.ts');
  const deps = read('lib/worldBookDeps.ts');
  assert.match(src, /worldBookDepsMatch/);
  assert.match(src, /worldBookDepHit/);
  assert.match(src, /worldBookHasDeps/);
  assert.match(src, /hasDeps && !worldBookDepsMatch/);
  assert.match(src, /if \(!kwHit\) continue/);
  assert.match(deps, /rooms\.includes\(opts\.room\)/);
  assert.doesNotMatch(src, /live = book\.filter\(\(e\) => e\.enabled && asTrimmedString\(e\.content\) && inScope/);
});

test('ModEditorPanel_只留世界书栏目_禁止娱乐圈地点回退', () => {
  const panel = read('components/ModEditorPanel.tsx');
  assert.doesNotMatch(panel, /title="详细设定"/);
  assert.doesNotMatch(panel, /title="节日"/);
  assert.doesNotMatch(panel, /ModLoreEditor|ModFestivalEditor/);
  assert.match(panel, /title="世界书"/);
  // 功能注释：注释可提 LIVE_* 禁令；生产代码不得 import / 回退调用
  assert.doesNotMatch(panel, /import \{[^}]*LIVE_LOCATIONS/);
  assert.doesNotMatch(panel, /=\s*LIVE_LOCATIONS|LIVE_LOCATIONS\.map/);
  assert.doesNotMatch(panel, entNames);
  assert.match(panel, /foldLoreFestivalsIntoWorldBook/);
  assert.match(panel, /worldBookMissingDepsErrors/);
  // 功能注释：旧三栏编辑器文件必须删掉，避免又被接回
  assert.equal(existsSync(join(romance, 'components/ModLoreEditor.tsx')), false);
  assert.equal(existsSync(join(romance, 'components/ModFestivalEditor.tsx')), false);
  // 功能注释：依赖合并模块必须存在，否则部署后 ModEditorPanel 会 import 失败、界面回退到旧包
  assert.equal(existsSync(join(romance, 'lib/worldBookDeps.ts')), true);
});

test('WorldBookDepsPicker_空地点提示先去地点添加_不写死娱乐圈名', () => {
  const rules = read('components/WorldBookRules.tsx');
  assert.match(rules, /暂无地点，请先于「地点」中添加/);
  assert.match(rules, /暂无人物，请先于「人物」中添加/);
  // 功能注释：地点/人物可选，禁止再写「必须挂…否则不能保存」；文案用书面短句，避免白话长说明
  assert.doesNotMatch(rules, /必须挂至少一个地点或人物，否则不能保存/);
  assert.doesNotMatch(rules, /什么时候才发给 AI|勾选后：|一个都不勾/);
  assert.match(rules, /限定地点 · 选填/);
  assert.match(rules, /限定在场人物 · 选填/);
  assert.match(rules, /限定场合 · 选填/);
  assert.doesNotMatch(rules, entNames);
  assert.doesNotMatch(rules, /LIVE_LOCATIONS/);
  const panel = read('components/WorldBookPanel.tsx');
  assert.match(panel, /getWorld\(\)\.content\.rooms/);
  assert.doesNotMatch(panel, /未挂地点或人物，不能保存/);
  assert.doesNotMatch(panel, /必须挂本作品地点或人物/);
  // 功能注释：注释可提 LIVE_* 禁令；生产代码不得 import / 回退调用
  assert.doesNotMatch(panel, /import \{[^}]*LIVE_LOCATIONS/);
  assert.doesNotMatch(panel, /=\s*LIVE_LOCATIONS|LIVE_LOCATIONS\.map/);
  assert.doesNotMatch(panel, entNames);
  const modWb = read('components/ModWorldBookEditor.tsx');
  assert.doesNotMatch(modWb, /未挂依赖 · 不能保存/);
  assert.doesNotMatch(modWb, /必须挂本作品地点或人物/);
  assert.doesNotMatch(modWb, entNames);
  const audit = read('game/refAudit.ts');
  assert.doesNotMatch(audit, /未挂本作品的地点或人物，保存模组前须补挂/);
});

test('ai_不再单独注入loreBlock与festivalBlock', () => {
  const ai = read('lib/ai.ts');
  assert.doesNotMatch(ai, /loreBlock\(/);
  assert.doesNotMatch(ai, /festivalBlock\(/);
  assert.match(ai, /worldBookBlock\(/);
});

test('editorHubMenus_只有世界书没有详细设定节日', () => {
  const menus = read('lib/editorHubMenus.ts');
  assert.match(menus, /label: "世界书"/);
  assert.doesNotMatch(menus, /详细设定|节日/);
});

test('世界书游戏内可见性_缺省常驻_显式false才隐藏', () => {
  const blank = blankWorldBookEntry(10);
  assert.equal(blank.showInGame, true);
  assert.equal(isWorldBookPlayerVisible(blank), true);
  assert.equal(isWorldBookPlayerVisible({ showInGame: undefined }), true);
  assert.equal(isWorldBookPlayerVisible({ showInGame: false }), false);
  assert.equal(isWorldBookPlayerVisible({ showInGame: true }), true);
  assert.equal(isWorldBookPlayerVisible({ _mem: true }), true);
  assert.equal(isWorldBookPlayerVisible({ _player: true }), true);
  assert.equal(isWorldBookPlayerVisible({ showInGame: false, _mem: true }), true);
  const playerBlank = blankPlayerWorldBookEntry(40);
  assert.equal(playerBlank.showInGame, true);
  assert.equal(playerBlank._player, true);
  assert.equal(isWorldBookPlayerVisible(playerBlank), true);

  const list = listPlayerVisibleWorldBook([
    { id: 'a', title: '公开背景', keywords: [], content: '世界很大', enabled: true, showInGame: true, order: 20 },
    { id: 'b', title: '剧透结局', keywords: [], content: '其实是反派', enabled: true, showInGame: false, order: 10 },
    { id: 'c', title: '旧条目', keywords: [], content: '无字段', enabled: true, order: 5 },
    { id: 'd', title: '', keywords: [], content: '', enabled: true, showInGame: true, order: 1 },
    { id: 'e', title: '关键往事', keywords: [], content: '分手了', enabled: true, _mem: true, order: 30 },
    { id: 'f', title: '我的笔记', keywords: [], content: '记得送礼', enabled: true, _player: true, order: 15 },
  ]);
  // 缺省 / true / 自建 / 记忆均可见；仅显式 false 的 b 与空壳 d 排除
  assert.deepEqual(list.map((e) => e.id), ['c', 'f', 'a', 'e']);
  assert.equal(list[2].title, '公开背景');
});

test('作者与玩家UI_接线游戏内展示开关与菜单入口', () => {
  const modWb = read('components/ModWorldBookEditor.tsx');
  assert.match(modWb, /在游戏内展示/);
  assert.match(modWb, /showInGame/);
  assert.match(modWb, /默认常驻/);
  const panel = read('components/WorldBookPanel.tsx');
  assert.match(panel, /在游戏内展示/);
  assert.match(panel, /showInGame/);
  assert.match(panel, /默认常驻/);
  const shell = read('components/GameShell.tsx');
  assert.match(shell, /PlayerWorldBookPanel/);
  assert.match(shell, /listPlayerVisibleWorldBook/);
  assert.match(shell, /label="世界书"/);
  assert.match(shell, /romaji="LORE"/);
  const player = read('components/PlayerWorldBookPanel.tsx');
  assert.match(player, /listPlayerVisibleWorldBook/);
  assert.match(player, /setWorldBook/);
  assert.match(player, /blankPlayerWorldBookEntry/);
  assert.match(player, /新增一条世界书条目/);
  const badges = read('components/WorldBookRules.tsx');
  assert.match(badges, /showInGame === false/);
  assert.match(badges, /隐藏/);
});
