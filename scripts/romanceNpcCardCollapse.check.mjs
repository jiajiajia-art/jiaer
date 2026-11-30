/**
 * 功能注释：人物表独立折叠契约——按卡折叠互不影响；收起仅保留头像/姓名/身份与展开按钮；数据仍在 content.npcs。
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = readFileSync(join(root, 'Romance/src/components/ModEditorPanel.tsx'), 'utf8');

/** 截取「人物」Section 内 npc 卡片 map 片段 */
function npcCardsBlock() {
  const start = src.indexOf('title="人物"');
  assert.ok(start > 0, '找不到人物 Section');
  const mapStart = src.indexOf('{npcs.map((n, i) => {', start);
  assert.ok(mapStart > start, '找不到人物卡片 map');
  const addBtn = src.indexOf('＋ 添加人物', mapStart);
  assert.ok(addBtn > mapStart, '找不到添加人物按钮');
  return src.slice(mapStart, addBtn);
}

test('人物表_每卡有独立折叠状态且按id互不影响', () => {
  assert.match(src, /collapsedNpcIds/);
  assert.match(src, /toggleNpcCardCollapsed/);
  assert.match(src, /useState<ReadonlySet<string>>\(\(\) => new Set\(\)\)/);
  assert.match(src, /npcCardKey/);
  const block = npcCardsBlock();
  assert.match(block, /data-npc-card-collapsed=\{cardCollapsed \? "1" : "0"\}/);
  assert.match(block, /data-npc-card-toggle="1"/);
  assert.match(block, /aria-label=\{cardCollapsed \? "展开人物表" : "折叠人物表"\}/);
  assert.match(block, /onClick=\{\(\) => toggleNpcCardCollapsed\(cardKey\)\}/);
});

test('人物表_折叠时仅渲染头像姓名身份与展开按钮_完整表单在展开分支', () => {
  const block = npcCardsBlock();
  // 功能注释：收起时隐藏删除与 AI；年龄等完整字段包在 !cardCollapsed 内
  assert.match(block, /\{!cardCollapsed && \(/);
  assert.match(block, /aria-label="年龄（必填）"/);
  const toggleIdx = block.indexOf('data-npc-card-toggle="1"');
  const ageIdx = block.indexOf('aria-label="年龄（必填）"');
  const collapsedGateIdx = block.indexOf('{!cardCollapsed && (', toggleIdx);
  assert.ok(toggleIdx >= 0 && ageIdx > toggleIdx, '展开按钮应在首行，年龄在完整表单区');
  assert.ok(collapsedGateIdx > toggleIdx && collapsedGateIdx < ageIdx, '完整表单须包在 !cardCollapsed 内');
  // 禁止仍用仅 Section 级折叠、无单卡 toggle 的旧形态
  assert.doesNotMatch(block, /npcs\.map\(\(n, i\) => \(\s*<div key=\{i\}/);
});

test('人物表_保留Section总折叠且默认单卡展开', () => {
  // 功能注释：待确认结论——保留「人物」总折叠；collapsedNpcIds 默认空 Set = 进入页默认展开
  assert.match(src, /title="人物"/);
  assert.match(src, /function Section\([\s\S]*?group-open:rotate-90/);
  assert.match(src, /useState<ReadonlySet<string>>\(\(\) => new Set\(\)\)/);
  assert.doesNotMatch(src, /setCollapsedNpcIds\(new Set\([\s\S]*npcs/);
});
