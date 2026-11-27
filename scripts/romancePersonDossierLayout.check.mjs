/**
 * 人物档案：上下两块 + 皮肤变量；资料能力只读作品配置；情感三列；履历入口已并入「TA 的记忆」。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const data = read('Romance/src/game/data.ts');
const fields = read('Romance/src/components/personFields.tsx');
const profile = read('Romance/src/components/PersonProfile.tsx');
const npcTab = read('Romance/src/components/NpcTab.tsx');

test('dossierStatKeys_配了order就不补未声明八维', () => {
  assert.match(data, /export const dossierStatKeys/);
  assert.match(data, /if \(ordered\.length\) return ordered/);
  assert.doesNotMatch(
    data.slice(data.indexOf('dossierStatKeys'), data.indexOf('dossierStatKeys') + 600),
    /RAW_STAT_ORDER\.filter\(\(k\) => !o\.includes/,
  );
});

test('StatBars_读dossierStatKeys_不写死容貌演技歌艺套', () => {
  assert.match(fields, /dossierStatKeys\(\)/);
  assert.match(fields, /个人能力两列卡/);
  const bars = fields.slice(fields.indexOf('export function StatBars'), fields.indexOf('export function BondMeterRow'));
  assert.doesNotMatch(bars, /\["容貌"/);
  assert.doesNotMatch(bars, /npcLooksFromStats/);
  assert.doesNotMatch(bars, /STAT_ORDER/);
  assert.match(bars, /grid-cols-2/);
  assert.match(bars, /bg-coral/);
});

test('情感关系_三列现任伴侣父母子女', () => {
  assert.match(fields, /现任伴侣/);
  assert.match(fields, /grid-cols-3/);
  assert.match(fields, /暂无记录/);
  assert.match(fields, /未知/);
  const rel = fields.slice(fields.indexOf('export function ProfileRelations'), fields.indexOf('export function relationRefsOf'));
  assert.doesNotMatch(rel, /grid-cols-2/);
});

test('页签选中色与圆角读皮肤变量', () => {
  assert.match(fields, /bg-coral text-paper/);
  assert.match(fields, /rounded-\[var\(--radius-ui\)\]/);
  assert.match(fields, /rounded-\[var\(--radius-ui-sm\)\]/);
});

test('PersonProfile_上下两块_资料情感_经营卡无履历', () => {
  assert.match(profile, /label: "资料"/);
  assert.match(profile, /label: "情感"/);
  assert.match(profile, /人物档案不再展示「个人能力」/);
  assert.doesNotMatch(profile, /title="个人能力"/);
  assert.match(profile, /可攻略/);
  assert.match(profile, /BondMeterRow/);
  assert.doesNotMatch(profile, /私下联系|线下联系/);
  assert.match(profile, /好感靠当面交谈/);
  assert.doesNotMatch(profile, /title="履历"/);
  assert.doesNotMatch(profile, /NpcResumeModal/);
  assert.match(profile, /ProfileMemory/);
  assert.match(profile, /title="表白"/);
  assert.match(profile, /var\(--radius-ui-lg\)|rounded-\[var\(--radius-ui-lg\)\]/);
  assert.match(profile, /border-line/);
  assert.match(profile, /bg-paper/);
  // 心境在头像卡下方气泡，不在情感页底部
  assert.match(profile, /心境挂在头像卡下方用气泡展示/);
  assert.match(profile, /rotate-45 border-l border-t border-line bg-paper-2/);
  const heart = profile.slice(profile.indexOf('id: "heart"'), profile.indexOf('editOpen &&'));
  assert.doesNotMatch(heart, /\{mood &&/);
});

test('NpcTab_人物档案复用PersonProfile_不硬编码粉金渐变卡', () => {
  assert.match(npcTab, /import PersonProfile from "\.\/PersonProfile"/);
  assert.match(npcTab, /<PersonProfile pid=\{npc\.id\}/);
  assert.doesNotMatch(npcTab, /title="个人能力"/);
  assert.doesNotMatch(npcTab, /label: "资料"/);
  assert.doesNotMatch(npcTab, /BondMeterRow/);
  assert.doesNotMatch(npcTab, /资料 · 能力/);
  assert.doesNotMatch(npcTab, /情感 · 互动/);
  assert.doesNotMatch(npcTab, /#ff5f96/);
});
