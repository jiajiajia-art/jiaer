/**
 * 游戏回合解析：状态块容错 / 对话识别 / 新人物登记 / 支线交回主线
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterReplyUiSections, parseStepJson, sanitizeSystemTip, splitReplyStatus, splitReplyUiSections } from '../Romance/src/lib/stepParse.ts';

test('system_素人期局势摘要应丢弃_数值只认state_diff', () => {
  assert.equal(sanitizeSystemTip('第一周 · 素人期: 入府两日，请安被免。主线『金丝雀的翻身局』仍在『金丝雀入笼』阶段。'), undefined);
  assert.equal(sanitizeSystemTip('第 1 周 · 素人期：近况摘要'), undefined);
  assert.equal(sanitizeSystemTip('获得新线索：仪门旁的铜铃坏了'), '获得新线索：仪门旁的铜铃坏了');
});

test('正文中的时间和地点可提取，附注不进入状态栏', () => {
  const story = '脚下传来枯叶的细响。';
  const options = '请选择接下来的行动：\n1. 随她进门';
  const reply = `${story}\n【当前时间：承平某年 三月初七 清晨】 〔注：本局以 365 天为限，按剧情推进〕\n【当前地点：仪门】\n${options}`;
  assert.deepEqual(splitReplyStatus(reply), {
    prose: `${story}\n${options}`,
    world: { time: '承平某年 三月初七 清晨', location: '仪门' },
  });
});

test('可选段落不进入正文，旧存档保留实际剧情和系统消息', () => {
  const story = '喜烛燃下去小半截。';
  assert.deepEqual(splitReplyUiSections(`${story}\n\n【可选】\n追着青禾再问\n先歇下养神`), { prose: story, hasUiSections: true });
  const entries = [
    { kind: 'narration', text: story },
    { kind: 'narration', text: '【可选】' },
    { kind: 'narration', text: '追着青禾再问' },
    { kind: 'system', text: '获得新线索' },
  ];
  assert.deepEqual(filterReplyUiSections(entries, (entry) => entry.kind === 'narration' ? entry.text : undefined).lines, [entries[0], entries[3]]);
});

test('游戏信息和手写选项不作为剧情展示', () => {
  const panels = '【游戏信息】\n- 玩家初始资金：0.0万\n\n【剧情选项】\n1. 跟着沈砚去空教室\n\n请从下方选项中选择一个。';
  assert.deepEqual(splitReplyUiSections(panels), { prose: '', hasUiSections: true });
  assert.deepEqual(splitReplyUiSections(`${panels}\n【剧情正文】\n走廊尽头响起了脚步声。`), {
    prose: '【剧情正文】\n走廊尽头响起了脚步声。',
    hasUiSections: true,
  });
});

const ok = (s) => { const r = parseStepJson(s); assert.ok(r.obj, `应能解析：${s.slice(0, 40)}（${r.reason}）`); return r.obj; };

test('状态块_字符串里JSON转义换行与制表符', () => {
  assert.equal(
    ok('正文\n```json\n{"narration":"第一行\\n第二行\\ta","options":["a"]}\n```').narration,
    '第一行\n第二行\ta',
  );
});
test('状态块_正文里有花括号时用代码块包住状态', () => {
  assert.deepEqual(
    ok('他看着{user}笑了。\n```json\n{"options":["走","留"]}\n```').options,
    ['走', '留'],
  );
});
test('状态块_全角标点作JSON语法须判失败', () => {
  assert.equal(parseStepJson('```json\n{“options”：[“a”，“b”]}\n```').reason, 'invalid');
});
test('状态块_字符串内容里的全角标点和中文引号原样保留', () => {
  assert.equal(ok('```json\n{"narration":"你好，世界：他说“走”了","options":[]}\n```').narration, '你好，世界：他说“走”了');
});
test('状态块_截断仍判失败不硬补', () => {
  assert.equal(parseStepJson('```json\n{"narration":"x","options":["a"').reason, 'truncated');
});

const ai = readFileSync(new URL('../Romance/src/lib/ai.ts', import.meta.url), 'utf8');
const ctx = readFileSync(new URL('../Romance/src/store/GameContext.tsx', import.meta.url), 'utf8');
test('对话_兼容 名字：台词 与动作括注，单字旁白不当说话人', () => {
  assert.match(ai, /NON_SPEAKER = /);
  assert.match(ai, /NARRATED_SPEECH = /);
  assert.match(ai, /name.length >= 2/);
});
test('新人物_仅从结构化状态登记，照抄已有 id 不并入旧角色', () => {
  assert.doesNotMatch(ai, /withSpeakerNewcomers|namesActingInNarration/);
  assert.match(ai, /looksLikeOtherPerson\(npc, ncName, nc\)/);
  assert.match(ctx, /effectiveStep = isOoc \? \{ options: working.options \} : step!/);
});
test('支线_结束后结果交回主线；进不去支线不消耗', () => {
  assert.match(ctx, /function withSideOutcome/);
  assert.match(ctx, /if \(!g\.branch && isConfigured\(cfg\)\) persist\(mark\(g, "played"\)\)/);
});
test('转场_同场人物随主角换场景', () => {
  // 功能注释：出场名单走 resolveSceneCast；在场者落到当前房间，离场者挪开
  assert.match(ctx, /resolveSceneCast\(/);
  assert.match(ctx, /for \(const id of onStage\)/);
  assert.match(ctx, /mobs\[id\] = here/);
  assert.match(ctx, /for \(const id of departed\)/);
});
