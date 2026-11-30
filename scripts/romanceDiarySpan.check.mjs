/**
 * 推进手记起止天：用游戏日历（sim.day 0 基）换算「第 N 天」；
 * 单日推进须「第 1 天 → 第 2 天」，并覆盖跨月序数与多天推进。
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { fmtAdvanceDaySpan, gameDayOrdinal } from '../Romance/src/game/diarySpan.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

test('gameDayOrdinal_0基生涯日转展示第N天', () => {
  assert.equal(gameDayOrdinal(0), 1);
  assert.equal(gameDayOrdinal(1), 2);
  assert.equal(gameDayOrdinal(29), 30);
  assert.equal(gameDayOrdinal(-3), 1);
});

test('fmtAdvanceDaySpan_单日推进_第1天到第2天', () => {
  // 验收：6 月 1 日（day0）点推进到 6 月 2 日（day1）
  assert.equal(fmtAdvanceDaySpan(0, 1), '第 1 天 → 第 2 天，共 1 天');
});

test('fmtAdvanceDaySpan_跨月仍按生涯序数递增', () => {
  // 开局 day0 起第 30→31 天：日历上可跨月，展示序数仍 +1，不得塌成同天
  assert.equal(fmtAdvanceDaySpan(29, 30), '第 30 天 → 第 31 天，共 1 天');
});

test('fmtAdvanceDaySpan_多天推进_起止与共天数一致', () => {
  assert.equal(fmtAdvanceDaySpan(0, 7), '第 1 天 → 第 8 天，共 7 天');
  assert.equal(fmtAdvanceDaySpan(2, 5), '第 3 天 → 第 6 天，共 3 天');
});

test('makeDiary_接线用游戏日历起止_禁止终点用0基day', () => {
  const ctx = read('Romance/src/store/GameContext.tsx');
  assert.match(ctx, /fmtAdvanceDaySpan\s*\(\s*a\.day\s*,\s*b\.day\s*\)/);
  assert.match(ctx, /gameDayOrdinal\s*\(\s*g\.sim\.day\s*\)/);
  assert.match(ctx, /gameDayOrdinal\s*\(\s*now\.sim\.day\s*\)/);
  // 禁止旧 bug：终点直接拼 b.day（0 基）导致「第 1 天 → 第 1 天」
  assert.doesNotMatch(ctx, /第 \$\{a\.day \+ 1\} 天 → 第 \$\{b\.day\} 天/);
  assert.doesNotMatch(ctx, /游戏第 \$\{g\.sim\.day \+ 1\}～\$\{now\.sim\.day\} 天/);
});
