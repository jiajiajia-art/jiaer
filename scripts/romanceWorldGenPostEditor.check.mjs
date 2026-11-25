/**
 * 生成完成后的创建世界编辑器（ModEditorPanel fluid / authorSimplify）回归契约：
 * - 基础主路径顺序与作者态标记
 * - 选填项默认折叠；底栏 DIY 可添加页签且不默认折叠
 * - 隐藏模组库高级字段（版本/作者/类型/依赖）
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const romance = join(root, 'Romance/src');
const panel = readFileSync(join(romance, 'components/ModEditorPanel.tsx'), 'utf8');
const wiz = readFileSync(join(romance, 'components/WorldGenWizard.tsx'), 'utf8');

test('生成后编辑器_fluid挂载与作者态标记', () => {
  assert.match(wiz, /fluid/);
  assert.match(wiz, /ModEditorPanel/);
  assert.match(panel, /const authorSimplify = !!fluid/);
  assert.match(panel, /data-author-form=\{authorSimplify \? "post-gen" : "full"\}/);
  assert.doesNotMatch(panel, /写一句你想玩|怎么玩|帮你搭/);
});

test('生成后编辑器_标题为创建世界且隐藏高级基本信息', () => {
  assert.match(panel, /: "创建世界"\}/);
  assert.match(panel, /authorSimplify \? \([\s\S]*?作品名称 \*/);
  assert.match(panel, /\{!authorSimplify \? \([\s\S]*?版本号/);
  assert.match(panel, /\{!authorSimplify \? \([\s\S]*?世界观（单选）/);
});

test('生成后编辑器_基础主路径默认展开_选填默认折叠', () => {
  assert.match(panel, /title="时间与推进"[\s\S]{0,420}defaultOpen=\{authorSimplify \|\| undefined\}/);
  assert.match(panel, /title="头像"[\s\S]{0,220}defaultOpen/);
  assert.match(panel, /title="建角"[\s\S]{0,600}defaultOpen=\{authorSimplify \|\| undefined\}/);
  assert.match(panel, /title="地点"[\s\S]{0,200}defaultOpen=\{authorSimplify \|\| undefined\}/);
  assert.match(panel, /title="音乐"[\s\S]{0,120}collapsed/);
  assert.match(panel, /title="已添加的玩法"[\s\S]{0,200}collapsed=\{authorSimplify\}/);
  assert.match(panel, /title="底栏 DIY"/);
  assert.match(panel, /添加页签 · 改名 · 排序 · 显隐/);
  const chunk = panel.slice(panel.indexOf('title="底栏 DIY"'), panel.indexOf('title="底栏 DIY"') + 350);
  assert.doesNotMatch(chunk, /collapsed=\{authorSimplify\}/);
});

test('生成后编辑器_作者态分区源码顺序', () => {
  const basic = panel.indexOf('title="基本信息"');
  const time = panel.indexOf('title="时间与推进"');
  const avatar = panel.indexOf('title="头像"');
  const creation = panel.indexOf('title="建角"');
  const rooms = panel.indexOf('title="地点"');
  const musicAuthor = panel.indexOf('作者态将音乐置于地点之后');
  const musicTitle = panel.indexOf('title="音乐"', rooms);
  const plays = panel.indexOf('title="已添加的玩法"');
  const nav = panel.indexOf('title="底栏 DIY"');

  assert.ok(basic > 0);
  assert.ok(time > basic && avatar > time && creation > avatar && rooms > creation);
  assert.ok(musicAuthor > rooms && musicTitle > rooms);
  assert.ok(plays > musicTitle && nav > plays);
});

test('生成后编辑器_不恢复开局游玩偏好且不口语化', () => {
  assert.doesNotMatch(panel, /title="开局游玩偏好"/);
  assert.doesNotMatch(panel, /PlayPrefsPicker/);
  assert.doesNotMatch(panel, /title="加玩法"|底部按钮|title="配乐"|叙事口吻|故事怎么玩/);
});

test('生成后骨架_draftModFromWorldGen保留资金与禁止清单', async () => {
  const mod = await import(pathToFileURL(join(romance, 'lib/worldGenWizard.ts')).href);
  const draft = mod.draftModFromWorldGen({
    title: '雾港来信',
    setting: '玩家继承海边旅店，在往来旅客中寻找姐姐。',
    forbidGen: '不要血腥虐杀',
    aiPolish: true,
    engineId: 'balanced',
    contentIds: [...mod.contentIdsFromEditorSteps(mod.DEFAULT_WORLD_GEN_EDITOR_STEP_IDS)],
    editorStepIds: [...mod.DEFAULT_WORLD_GEN_EDITOR_STEP_IDS],
    scopeVersion: mod.WORLD_GEN_SCOPE_VERSION,
  });
  assert.equal(draft.kind, 'world');
  assert.equal(draft.name, '雾港来信');
  assert.equal(draft.content.startMoney, 0);
  assert.equal(draft.content.moneyLabel, '元');
  assert.equal(draft.content.cover.title, '雾港来信');
  assert.match(draft.content.prompt.extraRules || '', /【禁止生成】/);
  assert.match(draft.content.prompt.extraRules || '', /不要血腥虐杀/);
  assert.equal(draft.content.playModInstalls, undefined);
  assert.equal(draft.content.features.pregnancy, false);
});
