/**
 * 小说模式排版：顶栏三行（名牌 / 状态 / 可展开主线）+ 场景上内容卡（地点天气/外出/正文/输入）；
 * 颜色与圆角只读皮肤变量；底栏仍走创作者配置。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const read = (rel) => readFileSync(join(romance, rel), 'utf8');

test('homeMainQuest_附带进度字段', async () => {
  const lib = await import(pathToFileURL(join(romance, 'lib/homeMainQuest.ts')).href);
  const lines = [{
    id: 'main1',
    name: '寻找失踪的同学',
    nodes: [
      { id: 'n1', name: '打听线索', conds: [] },
      { id: 'n2', name: '找到同学', conds: [] },
    ],
  }];
  const q0 = lib.homeMainQuest({ flags: {}, clockMin: 480, day: 0 }, lines);
  assert.equal(q0?.stepName, '打听线索');
  assert.equal(q0?.done, 0);
  assert.equal(q0?.total, 2);
  assert.equal(q0?.progress, 0);

  const q1 = lib.homeMainQuest({ flags: { 'quest:n1': 1 }, clockMin: 480, day: 0 }, lines);
  assert.equal(q1?.stepName, '找到同学');
  assert.equal(q1?.done, 1);
  assert.equal(q1?.total, 2);
  assert.equal(q1?.progress, 0.5);

  const prog = lib.questProgressOf(lines[0], { flags: { 'quest:n1': 1, 'quest:n2': 1 }, clockMin: 0, day: 0 });
  assert.equal(prog.done, 2);
  assert.equal(prog.progress, 1);
});

test('TopbarView_剧情模式头像与状态同行且主线点开任务弹窗', () => {
  const tb = read('components/TopbarView.tsx');
  assert.match(tb, /novelLayout\?: boolean/);
  assert.match(tb, /data-layout="novel"/);
  assert.match(tb, /novel-quest/);
  assert.match(tb, /打开人物档案/);
  assert.match(tb, /行动/);
  assert.match(tb, /questProgress/);
  // 剧情顶栏圆角现为 10px，不再用 --radius-ui
  assert.match(tb, /rounded-\[10px\]/);
  assert.match(tb, /bg-jade/);
  assert.match(tb, /text-ink/);
  // 功能注释：小说顶栏固定圆角方头像；名牌单行，不另起「查看档案」
  assert.match(tb, /shape="rounded"/);
  const novelBlock = tb.slice(tb.indexOf('novelLayout && !compact'), tb.indexOf('} else {'));
  assert.doesNotMatch(novelBlock, /查看档案/);
  // 功能注释：日/行动/金钱与头像同一行，不再单独占第二行；不展示第N周
  // 日/行动/金钱并成 novelMetrics，与头像、菜单同一行
  assert.match(tb, /novelProfile\}[\s\S]*?\{novelMetrics\}[\s\S]*?\{novelMenu/);
  assert.doesNotMatch(novelBlock, /weekLabel|第\$\{/);
  // 功能注释：主线行展示标题；点开派发任务弹窗；整块顶栏可折叠（非只折主线行）
  // 主线标题优先步骤名，其次线路名
  assert.match(tb, /const questTitle = questStep \|\| questLine \|\| "暂无主线目标"/);
  assert.match(tb, /data\.questLineName\?\.trim\(\)/);
  assert.match(tb, /data\.questStep\?\.trim\(\)/);
  assert.match(tb, /openQuest\(\)/);
  assert.match(tb, /aria-label="打开任务主线"/);
  assert.match(tb, /aria-label="折叠顶栏"/);
  assert.match(tb, /aria-label="展开顶栏"/);
  assert.match(tb, /topbarCollapsed/);
  assert.match(tb, /xh_topbar_collapsed/);
  // 功能注释：折叠细栏仍显示游戏名、日期与 pin 主属性
  assert.match(tb, /app-topbar-collapsed/);
  assert.match(tb, /collapsedTitle/);
  assert.match(tb, /collapsedDate/);
  assert.match(tb, /collapsedAttrs/);
  assert.match(tb, /heroAttrs/);
  assert.doesNotMatch(tb, /setQuestOpen/);
  assert.doesNotMatch(tb, /折叠主线条|展开主线条|xh_novel_quest_collapsed/);
  // 主线进度是细条加百分比
  assert.match(tb, /h-0\.5 min-w-0 flex-1 overflow-hidden rounded-full bg-jade\/12/);
  assert.match(tb, /\{pct\}%/);
  // 小说排版不硬编码 mock 粉色
  assert.doesNotMatch(tb.slice(tb.indexOf('novelLayout && !compact'), tb.indexOf('} else {')), /#f[0-9a-f]{5}|pink|rose-|#e8d/i);
});

test('GameShell_小说模式传novelLayout与进度', () => {
  const shell = read('components/GameShell.tsx');
  assert.match(shell, /novelLayout=\{novelLayout\}/);
  assert.match(shell, /playPrefsOf\(game\)\.mode === "novel"/);
  // Studio 预览也要开小说顶栏，不能用 !authorPreviewing 关掉
  assert.doesNotMatch(shell, /mode === "novel" && !authorPreviewing/);
  assert.match(shell, /questOnly=\{authorPreviewing && !novelLayout\}/);
  assert.match(shell, /questProgress:\s*mainQuest\.progress/);
  assert.match(shell, /questDone:\s*mainQuest\.done/);
  assert.match(shell, /questLineName: !novelLayout && mainQuest\.waitLabel \? undefined : mainQuest\.lineName/);
});

test('HomeTab_小说内容卡地点天气外出与输入', () => {
  const home = read('components/HomeTab.tsx');
  assert.match(home, /novelCard=\{isNovel\}/);
  assert.match(home, /data-novel-card="1"/);
  assert.match(home, /novel-read-card/);
  // 输入坞在内容卡下方单独渲染，不再塞进 LocationHero footer
  assert.match(home, /\{!showMap && actionInput\}/);
  assert.match(home, /底边留给下方输入坞/);
  assert.doesNotMatch(home, /footer=\{isNovel \? actionInput/);
  assert.match(home, /rounded-\[var\(--radius-ui-lg\)\]/);
  // 功能注释：内容卡底色改由 --story-panel-a 驱动，不再写死 bg-paper/92
  assert.match(home, /novel-read-card/);
  assert.doesNotMatch(home, /bg-paper\/92/);
  assert.match(home, /overlay=\{!isNovel\}/);
  assert.match(home, /plain=\{isNovel\}/);
  assert.match(home, /!isNovel && !isAuthorPreview\(\)/);
  // 功能注释：小说模式不渲染「心事」块
  assert.match(home, /!isNovel && <Thoughts/);
  // 阅读卡铺满场景区，用 flex-1，不再限高 85%
  assert.match(home, /阅读卡铺满场景区/);
  assert.match(home, /novel-read-card[^"]*flex-1/);
  assert.doesNotMatch(home, /h-\[85%\]/);
  assert.doesNotMatch(home, /max-h-\[85%\]/);
  // 内容卡顶栏有地点 + 外出；子地点与外出同行，面包屑另起一行；不在卡片下方
  const heroStart = home.indexOf('function LocationHero');
  const heroEnd = home.indexOf('/* 世界 Tab', heroStart);
  const hero = heroStart >= 0 && heroEnd > heroStart ? home.slice(heroStart, heroEnd) : '';
  assert.match(hero, /外出/);
  assert.match(hero, /weather/);
  assert.match(hero, /IconPin/);
  assert.match(hero, /mode="actions"/);
  assert.match(hero, /mode="trail"/);
  // 功能注释：小说内容卡分支里 TreeNav 在顶栏，不在 belowCard 之后
  const novelCardBranch = hero.match(/if \(fill && novelCard\) \{[\s\S]*?\n  \}/)?.[0] ?? '';
  assert.match(novelCardBranch, /tone="card"/);
  assert.doesNotMatch(novelCardBranch, /\{belowCard\}[\s\S]*TreeNav/);
});

test('StoryTab_小说内容卡旁白普通段落与皮肤气泡', () => {
  const story = read('components/StoryTab.tsx');
  assert.match(story, /plain\?: boolean/);
  assert.match(story, /小说内容卡=普通段落/);
  // plain 分支气泡走皮肤圆角/纸色，不跟 mock 白底；旁白字号跟 --story-font-size，禁止写死 text-[Npx]
  assert.match(story, /plain\s*\r?\n\s*\? "dlg-bubble[^"]*rounded-\[var\(--radius-ui\)\][^"]*bg-paper/);
  assert.match(story, /plain \? \(\s*\r?\n\s*<p className="story-prose whitespace-pre-line leading-\[1\.8\]/);
  assert.doesNotMatch(story, /plain \? \(\s*\r?\n\s*<p className="story-prose[^"]*text-\[\d+(\.\d+)?px\]/);
  assert.match(story, /resolveSpeakerLabel/);
});

test('resolveSpeakerLabel_别名回落到档案全名', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/speakerLabel.ts')).href);
  const npcs = [{ id: 'n1', name: '冯建国', aliases: ['老冯'], affinity: 0 }];
  assert.equal(mod.resolveSpeakerLabel('老冯', npcs).label, '冯建国');
  assert.equal(mod.resolveSpeakerLabel('冯建国', npcs).label, '冯建国');
  assert.equal(mod.resolveSpeakerLabel('路人甲', npcs).label, '路人甲');
  assert.equal(mod.resolveSpeakerLabel('叶见月', npcs, '叶见月').me, true);
  assert.equal(mod.sameSpeakerLabel('老冯', '冯建国', npcs), true);
  assert.equal(mod.sameSpeakerLabel('老冯', '周桂英', npcs), false);
});
