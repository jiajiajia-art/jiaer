import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");

test("ruleOf_reads_choices_without_enabled_gate", () => {
  const src = read("Romance/src/game/worldRules.ts");
  assert.match(src, /choices\?\.\[dim\]/);
  assert.doesNotMatch(src, /return r\?\.enabled \? r\.choices/);
});

test("buildWorldRules_always_injects", () => {
  const src = read("Romance/src/lib/ai.ts");
  const start = src.indexOf("function buildWorldRules");
  assert.ok(start > 0);
  const fn = src.slice(start, start + 1200);
  assert.doesNotMatch(fn, /if\s*\([^)]*wr\.enabled[^)]*\)\s*return/);
});

test("startNew_syncs_before_bonds", () => {
  const src = read("Romance/src/store/GameContext.tsx");
  const iRules = src.indexOf("if (worldRules) g.worldRules = worldRules");
  const iSync = src.indexOf("syncWorldRules(g.worldRules", iRules);
  const iBonds = src.indexOf("applyStartBonds", iRules);
  assert.ok(iRules > 0 && iSync > iRules);
  assert.ok(iBonds > iSync);
});

test("opening_no_Card_wrapper", () => {
  const src = read("Romance/src/components/CharacterCreate.tsx");
  assert.match(src, /data-world-rules-step/);
  assert.ok(!src.includes('<Card title="世界规则"'));
  assert.doesNotMatch(src, /<h3[^>]*>世界规则<\/h3>/);
  assert.doesNotMatch(src, /不改即现实默认/);
});

test("WorldRuleCards_no_system_dump", () => {
  const src = read("Romance/src/components/WorldRulesPanel.tsx");
  assert.doesNotMatch(src, /ruleEffects/);
  assert.match(src, /choiceMap\[id\]/);
});